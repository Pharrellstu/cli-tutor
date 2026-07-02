import fs from "node:fs";
import path from "node:path";
import { validateCourseDir } from "../courseLoader.js";
import { outlinePrompt, modulePrompt, repairPrompt } from "./prompts.js";
import type { AgentRunner, GenerationEvent, GenerationSpec, RunResult } from "./types.js";

const GENERATION_TOOLS = ["Bash", "Read", "Write", "Edit", "Glob", "Grep"];
const MAX_REPAIR_ATTEMPTS = 2;

export class GenerationError extends Error {
  constructor(
    message: string,
    public readonly problems: string[] = [],
  ) {
    super(message);
    this.name = "GenerationError";
  }
}

function ensureRunOk(result: RunResult, phase: string): void {
  if (result.isError) {
    throw new GenerationError(
      `Agent run failed during ${phase} (exit ${result.exitCode}): ${result.text.slice(0, 2000)}`,
    );
  }
}

/**
 * Runs the phased generation pipeline: outline -> steps per module -> validate
 * (with repair loop). Emits progress events throughout. On success the course
 * folder is a valid, loadable course.
 */
export async function generateCourse(
  runner: AgentRunner,
  spec: GenerationSpec,
  onEvent: (e: GenerationEvent) => void,
): Promise<void> {
  fs.mkdirSync(spec.folder, { recursive: true });
  const runOpts = { cwd: spec.folder, allowedTools: GENERATION_TOOLS };
  let sessionId: string | undefined;

  // Phase 1: outline
  onEvent({ phase: "outline", status: "Designing your curriculum…" });
  const outline = await runner.run(outlinePrompt(spec), runOpts, (line) =>
    onEvent({ phase: "outline", status: "Designing your curriculum…", detail: line }),
  );
  ensureRunOk(outline, "outline");
  sessionId = outline.sessionId;

  // Read the outline's module list (source of truth for phase 2).
  const manifestPath = path.join(spec.folder, "course.json");
  if (!fs.existsSync(manifestPath)) {
    throw new GenerationError("Agent did not produce course.json during the outline phase");
  }
  let moduleDirs: string[];
  try {
    moduleDirs = JSON.parse(fs.readFileSync(manifestPath, "utf8")).modules ?? [];
  } catch {
    throw new GenerationError("Agent produced an unreadable course.json");
  }
  if (moduleDirs.length === 0) throw new GenerationError("course.json lists no modules");

  // Phase 2: steps, module by module, in the same session so the format spec
  // and course context carry over.
  for (const [i, moduleDir] of moduleDirs.entries()) {
    const status = `Writing lessons & tests — module ${i + 1} of ${moduleDirs.length}`;
    onEvent({ phase: "steps", status });
    const res = await runner.run(
      modulePrompt(moduleDir),
      { ...runOpts, resumeSessionId: sessionId },
      (line) => onEvent({ phase: "steps", status, detail: line }),
    );
    ensureRunOk(res, `module ${moduleDir}`);
    sessionId = res.sessionId ?? sessionId;
  }

  // Phase 3: validate, with repair loop.
  for (let attempt = 0; ; attempt++) {
    onEvent({ phase: "validate", status: "Checking course structure…" });
    const { problems } = validateCourseDir(spec.folder);
    if (problems.length === 0) break;
    if (attempt >= MAX_REPAIR_ATTEMPTS) {
      throw new GenerationError(
        `Course still invalid after ${MAX_REPAIR_ATTEMPTS} repair attempts`,
        problems,
      );
    }
    const status = `Fixing ${problems.length} issue${problems.length === 1 ? "" : "s"}…`;
    onEvent({ phase: "validate", status });
    const res = await runner.run(
      repairPrompt(problems),
      { ...runOpts, resumeSessionId: sessionId },
      (line) => onEvent({ phase: "validate", status, detail: line }),
    );
    ensureRunOk(res, "repair");
    sessionId = res.sessionId ?? sessionId;
  }

  onEvent({ phase: "done", status: "Course ready" });
}
