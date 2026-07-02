import fs from "node:fs";
import path from "node:path";
import type { AgentRunner, RunOptions, RunResult } from "../../src/agents/types.js";
import { FIXTURE_COURSE } from "../helpers.js";

export interface RecordedRun {
  prompt: string;
  opts: RunOptions;
}

/**
 * Simulates the generating agent by copying pieces of the fixture course into
 * the target folder at the right phase, exactly as the real agent would create
 * files. Configurable to produce broken output and to fix it on repair.
 */
export class FakeGeneratorRunner implements AgentRunner {
  runs: RecordedRun[] = [];
  private sessionCounter = 0;

  constructor(
    private readonly behavior: {
      /** Sabotage: delete this file after the module phase to force a repair */
      breakFile?: string;
      /** Whether the repair run actually fixes the problem */
      repairWorks?: boolean;
    } = {},
  ) {}

  async run(
    prompt: string,
    opts: RunOptions,
    onActivity?: (line: string) => void,
  ): Promise<RunResult> {
    this.runs.push({ prompt, opts });
    onActivity?.("[Write]");
    const folder = opts.cwd;

    if (prompt.includes("OUTLINE ONLY")) {
      for (const f of ["course.json", "setup.md"]) {
        fs.copyFileSync(path.join(FIXTURE_COURSE, f), path.join(folder, f));
      }
      fs.mkdirSync(path.join(folder, "modules", "01-basics"), { recursive: true });
      fs.copyFileSync(
        path.join(FIXTURE_COURSE, "modules/01-basics/module.json"),
        path.join(folder, "modules/01-basics/module.json"),
      );
      fs.cpSync(path.join(FIXTURE_COURSE, "workspace"), path.join(folder, "workspace"), {
        recursive: true,
      });
    } else if (prompt.includes('write every step of module "01-basics"')) {
      fs.cpSync(
        path.join(FIXTURE_COURSE, "modules/01-basics/steps"),
        path.join(folder, "modules/01-basics/steps"),
        { recursive: true },
      );
      fs.cpSync(path.join(FIXTURE_COURSE, ".tests"), path.join(folder, ".tests"), {
        recursive: true,
      });
      if (this.behavior.breakFile) {
        fs.rmSync(path.join(folder, this.behavior.breakFile), { force: true });
      }
    } else if (prompt.includes("failed validation")) {
      if (this.behavior.repairWorks && this.behavior.breakFile) {
        const rel = this.behavior.breakFile;
        fs.cpSync(path.join(FIXTURE_COURSE, rel), path.join(folder, rel));
      }
    }

    return {
      text: "done",
      sessionId: `session-${++this.sessionCounter}`,
      isError: false,
      exitCode: 0,
    };
  }
}

/** Returns canned tutor replies and records every prompt. */
export class FakeTutorRunner implements AgentRunner {
  runs: RecordedRun[] = [];

  constructor(private readonly reply = "What do you think `return` does here?") {}

  async run(
    prompt: string,
    opts: RunOptions,
    onActivity?: (line: string) => void,
  ): Promise<RunResult> {
    this.runs.push({ prompt, opts });
    onActivity?.(this.reply);
    return { text: this.reply, sessionId: "tutor-session-1", isError: false, exitCode: 0 };
  }
}
