import fs from "node:fs";
import path from "node:path";
import type { LoadedCourse } from "@cli-tutor/shared";
import { stepKey } from "@cli-tutor/shared";
import { resolveInside } from "../paths.js";
import { loadProgress } from "../progress.js";
import { findStep } from "../courseLoader.js";
import { TUTOR_SYSTEM_PROMPT, tutorPrompt } from "./prompts.js";
import type { AgentRunner } from "./types.js";

const TUTOR_TOOLS = ["Read", "Glob", "Grep"];
const TUTOR_TIMEOUT_MS = 3 * 60_000;

/**
 * Context-aware Socratic tutor. Keeps one agent session per step so
 * follow-up questions have conversational memory.
 */
export class TutorService {
  /** "courseId stepKey" -> agent session id */
  private sessions = new Map<string, string>();

  constructor(private readonly runner: AgentRunner) {}

  async ask(
    course: LoadedCourse,
    moduleDir: string,
    stepDir: string,
    question: string,
    lastTestOutput: string | undefined,
    onDelta: (text: string) => void,
  ): Promise<{ reply: string }> {
    const found = findStep(course, moduleDir, stepDir);
    if (!found) throw new Error(`Unknown step ${moduleDir}/${stepDir}`);
    const key = stepKey(moduleDir, stepDir);
    const sessionKey = `${course.manifest.id} ${key}`;
    const existingSession = this.sessions.get(sessionKey);

    let prompt: string;
    if (existingSession) {
      // Session already holds lesson/code context; just continue the chat.
      prompt = lastTestOutput
        ? `Latest test output:\n${lastTestOutput}\n\n${question}`
        : question;
    } else {
      const progress = loadProgress(course);
      const revealed = progress.stepStats[key]?.hintsRevealed ?? 0;
      const stepRoot = path.join("modules", moduleDir, "steps", stepDir);
      const files: Record<string, string> = {};
      for (const rel of found.step.manifest.filesToOpen) {
        const abs = resolveInside(course.rootDir, path.join("workspace", rel));
        if (fs.existsSync(abs)) files[rel] = fs.readFileSync(abs, "utf8");
      }
      prompt = tutorPrompt({
        courseTitle: course.manifest.title,
        stepTitle: found.step.manifest.title,
        lessonMarkdown: fs.readFileSync(
          resolveInside(course.rootDir, path.join(stepRoot, "step.md")),
          "utf8",
        ),
        files,
        lastTestOutput,
        hintsAlreadySeen: found.step.manifest.hints.slice(0, revealed),
        question,
      });
    }

    const result = await this.runner.run(
      prompt,
      {
        cwd: course.rootDir,
        systemPrompt: TUTOR_SYSTEM_PROMPT,
        allowedTools: TUTOR_TOOLS,
        resumeSessionId: existingSession,
        timeoutMs: TUTOR_TIMEOUT_MS,
      },
      onDelta,
    );
    if (result.isError) throw new Error(`Tutor run failed: ${result.text.slice(0, 500)}`);
    if (result.sessionId) this.sessions.set(sessionKey, result.sessionId);
    return { reply: result.text };
  }
}
