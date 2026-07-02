import fs from "node:fs";
import path from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import websocket from "@fastify/websocket";
import { stepKey, type LoadedCourse } from "@cli-tutor/shared";
import { loadCourse, CourseValidationError, findStep, orderedStepKeys } from "./courseLoader.js";
import {
  loadProgress,
  isStepUnlocked,
  recordAttempt,
  revealNextHint,
  completeStep,
  markSetupCompleted,
} from "./progress.js";
import { runStepTest, runCheckCommand } from "./testRunner.js";
import { Registry } from "./registry.js";
import { resolveInside, PathEscapeError } from "./paths.js";
import { attachPtySession } from "./pty.js";

export interface ServerOptions {
  registryPath?: string;
}

interface CourseParams {
  id: string;
}
interface StepParams extends CourseParams {
  moduleDir: string;
  stepDir: string;
}

export async function buildServer(opts: ServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  await app.register(websocket);
  const registry = new Registry(opts.registryPath);

  const getCourse = (id: string): LoadedCourse => {
    const entry = registry.find(id);
    if (!entry) {
      const err = new Error("Unknown course") as Error & { statusCode: number };
      err.statusCode = 404;
      throw err;
    }
    return loadCourse(entry.path);
  };

  app.setErrorHandler((rawErr, _req, reply) => {
    const err = rawErr as Error & { statusCode?: number };
    if (err instanceof PathEscapeError) return reply.code(403).send({ error: err.message });
    if (err instanceof CourseValidationError)
      return reply.code(422).send({ error: "Invalid course", problems: err.problems });
    if (err.statusCode) return reply.code(err.statusCode).send({ error: err.message });
    app.log.error(err);
    return reply.code(500).send({ error: err.message });
  });

  app.get("/api/health", async () => ({ ok: true }));

  // ---- Course library ----

  app.get("/api/courses", async () => {
    const entries = registry.read().courses;
    return {
      courses: entries.map((entry) => {
        try {
          const course = loadCourse(entry.path);
          const progress = loadProgress(course);
          const total = orderedStepKeys(course).length;
          return {
            id: course.manifest.id,
            path: entry.path,
            lastOpenedAt: entry.lastOpenedAt,
            title: course.manifest.title,
            language: course.manifest.language,
            projectGoal: course.manifest.projectGoal,
            stepsTotal: total,
            stepsCompleted: progress.completedSteps.length,
            completed: progress.completedSteps.length === total,
          };
        } catch {
          return { id: entry.id, path: entry.path, error: "Course folder missing or invalid" };
        }
      }),
    };
  });

  app.post<{ Body: { path: string } }>("/api/courses/register", async (req, reply) => {
    const course = loadCourse(req.body.path); // throws 422 with problems if invalid
    registry.register(course.manifest.id, req.body.path);
    return reply.code(201).send({ id: course.manifest.id });
  });

  app.delete<{ Params: CourseParams }>("/api/courses/:id", async (req, reply) => {
    if (!registry.remove(req.params.id)) return reply.code(404).send({ error: "Unknown course" });
    return { ok: true };
  });

  // ---- One course ----

  app.get<{ Params: CourseParams }>("/api/courses/:id", async (req, reply) => {
    const entry = registry.find(req.params.id);
    if (!entry) return reply.code(404).send({ error: "Unknown course" });
    registry.touch(req.params.id);
    const course = loadCourse(entry.path);
    const progress = loadProgress(course);
    return {
      manifest: course.manifest,
      modules: course.modules.map((m) => ({
        dir: m.dir,
        title: m.manifest.title,
        summary: m.manifest.summary,
        steps: m.steps.map((s) => ({
          dir: s.dir,
          title: s.manifest.title,
          key: stepKey(m.dir, s.dir),
          completed: progress.completedSteps.includes(stepKey(m.dir, s.dir)),
          current: progress.currentStep === stepKey(m.dir, s.dir),
          unlocked: isStepUnlocked(progress, stepKey(m.dir, s.dir)),
        })),
      })),
      setup: {
        tools: course.manifest.tools,
        setupMd: fs.readFileSync(path.join(course.rootDir, "setup.md"), "utf8"),
        completed: progress.setupCompleted,
      },
      progress,
    };
  });

  // ---- Steps ----

  app.get<{ Params: StepParams }>(
    "/api/courses/:id/steps/:moduleDir/:stepDir",
    async (req, reply) => {
      const course = getCourse(req.params.id);
      const found = findStep(course, req.params.moduleDir, req.params.stepDir);
      if (!found) return reply.code(404).send({ error: "Unknown step" });
      const key = stepKey(req.params.moduleDir, req.params.stepDir);
      const progress = loadProgress(course);
      if (!isStepUnlocked(progress, key))
        return reply.code(403).send({ error: "Step is locked. Pass the previous step first." });

      const stepRoot = resolveInside(
        course.rootDir,
        path.join("modules", req.params.moduleDir, "steps", req.params.stepDir),
      );
      const revealed = progress.stepStats[key]?.hintsRevealed ?? 0;
      return {
        key,
        title: found.step.manifest.title,
        lesson: fs.readFileSync(path.join(stepRoot, "step.md"), "utf8"),
        filesToOpen: found.step.manifest.filesToOpen,
        hintsTotal: found.step.manifest.hints.length,
        hintsRevealed: found.step.manifest.hints.slice(0, revealed),
        completed: progress.completedSteps.includes(key),
      };
    },
  );

  app.post<{ Params: StepParams }>(
    "/api/courses/:id/steps/:moduleDir/:stepDir/hints/reveal",
    async (req, reply) => {
      const course = getCourse(req.params.id);
      const found = findStep(course, req.params.moduleDir, req.params.stepDir);
      if (!found) return reply.code(404).send({ error: "Unknown step" });
      const key = stepKey(req.params.moduleDir, req.params.stepDir);
      const progress = loadProgress(course);
      if (!isStepUnlocked(progress, key)) return reply.code(403).send({ error: "Step is locked" });

      const hints = found.step.manifest.hints;
      const index = revealNextHint(course, progress, key, hints.length);
      if (index === undefined)
        return reply.code(409).send({ error: "All hints already revealed", hintsTotal: hints.length });
      return { index, hint: hints[index], remaining: hints.length - index - 1 };
    },
  );

  app.post<{ Params: StepParams }>(
    "/api/courses/:id/steps/:moduleDir/:stepDir/run-tests",
    async (req, reply) => {
      const course = getCourse(req.params.id);
      const found = findStep(course, req.params.moduleDir, req.params.stepDir);
      if (!found) return reply.code(404).send({ error: "Unknown step" });
      const key = stepKey(req.params.moduleDir, req.params.stepDir);
      const progress = loadProgress(course);
      if (!isStepUnlocked(progress, key))
        return reply.code(403).send({ error: "Step is locked. Pass the previous step first." });

      recordAttempt(course, progress, key);
      const result = await runStepTest(course, found.step.manifest);
      if (result.passed) completeStep(course, progress, key);
      const updated = loadProgress(course);
      return {
        ...result,
        stepCompleted: result.passed,
        nextStep: updated.currentStep,
        courseCompleted: updated.currentStep === null,
      };
    },
  );

  // ---- Setup checks ----

  app.post<{ Params: CourseParams; Body: { toolIndex: number } }>(
    "/api/courses/:id/setup/check",
    async (req, reply) => {
      const course = getCourse(req.params.id);
      const tool = course.manifest.tools[req.body.toolIndex];
      if (!tool) return reply.code(404).send({ error: "Unknown tool" });
      const result = await runCheckCommand(course, tool.checkCommand);
      return { tool: tool.name, ...result };
    },
  );

  app.post<{ Params: CourseParams }>("/api/courses/:id/setup/complete", async (req) => {
    const course = getCourse(req.params.id);
    markSetupCompleted(course, loadProgress(course));
    return { ok: true };
  });

  // ---- Workspace files ----

  app.get<{ Params: CourseParams; Querystring: { path?: string } }>(
    "/api/courses/:id/files/tree",
    async (req) => {
      const course = getCourse(req.params.id);
      const rel = req.query.path ?? "workspace";
      const dir = resolveInside(course.rootDir, rel);
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      return {
        path: rel,
        entries: entries
          .filter((e) => e.name !== "node_modules" && e.name !== ".git")
          .map((e) => ({ name: e.name, type: e.isDirectory() ? "dir" : "file" }))
          .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1)),
      };
    },
  );

  app.get<{ Params: CourseParams; Querystring: { path: string } }>(
    "/api/courses/:id/files/content",
    async (req, reply) => {
      const course = getCourse(req.params.id);
      if (!req.query.path) return reply.code(400).send({ error: "path query param required" });
      const file = resolveInside(course.rootDir, req.query.path);
      if (!fs.existsSync(file)) return reply.code(404).send({ error: "File not found" });
      return { path: req.query.path, content: fs.readFileSync(file, "utf8") };
    },
  );

  app.put<{ Params: CourseParams; Querystring: { path: string }; Body: { content: string } }>(
    "/api/courses/:id/files/content",
    async (req, reply) => {
      const course = getCourse(req.params.id);
      if (!req.query.path) return reply.code(400).send({ error: "path query param required" });
      const file = resolveInside(course.rootDir, req.query.path);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, req.body.content, "utf8");
      return { ok: true };
    },
  );

  // ---- Terminal ----

  app.get<{ Params: CourseParams }>(
    "/api/courses/:id/terminal",
    { websocket: true },
    (socket, req) => {
      const { id } = req.params as CourseParams;
      const entry = registry.find(id);
      if (!entry) {
        socket.close(4004, "Unknown course");
        return;
      }
      const course = loadCourse(entry.path);
      attachPtySession(socket, path.join(course.rootDir, "workspace"));
    },
  );

  return app;
}
