import { execa } from "execa";
import type { LoadedCourse, StepManifest } from "@cli-tutor/shared";
import { resolveInside } from "./paths.js";

const DEFAULT_TIMEOUT_MS = 60_000;

export interface TestRunResult {
  passed: boolean;
  exitCode: number | null;
  /** Interleaved stdout + stderr */
  output: string;
  durationMs: number;
  timedOut: boolean;
}

/**
 * Runs a step's test command. cwd defaults to <course>/workspace; a step may
 * override it with a course-root-relative path, which is sandbox-checked.
 */
export async function runStepTest(course: LoadedCourse, step: StepManifest): Promise<TestRunResult> {
  const cwd = resolveInside(course.rootDir, step.test.cwd ?? "workspace");
  const started = Date.now();
  const result = await execa(step.test.command, {
    cwd,
    shell: true,
    all: true,
    reject: false,
    timeout: step.test.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    env: { CLI_TUTOR: "1" },
    extendEnv: true,
  });
  return {
    passed: result.exitCode === 0,
    exitCode: result.exitCode ?? null,
    output: result.all ?? "",
    durationMs: Date.now() - started,
    timedOut: result.timedOut ?? false,
  };
}

/** Runs a setup tool check command from the course root. */
export async function runCheckCommand(course: LoadedCourse, command: string): Promise<TestRunResult> {
  const started = Date.now();
  const result = await execa(command, {
    cwd: course.rootDir,
    shell: true,
    all: true,
    reject: false,
    timeout: 30_000,
  });
  return {
    passed: result.exitCode === 0,
    exitCode: result.exitCode ?? null,
    output: result.all ?? "",
    durationMs: Date.now() - started,
    timedOut: result.timedOut ?? false,
  };
}
