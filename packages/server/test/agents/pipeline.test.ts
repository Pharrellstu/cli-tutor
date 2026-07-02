import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { generateCourse, GenerationError } from "../../src/agents/pipeline.js";
import type { GenerationEvent, GenerationSpec } from "../../src/agents/types.js";
import { loadCourse } from "../../src/courseLoader.js";
import { FakeGeneratorRunner } from "./fakeRunner.js";

function specFor(folder: string): GenerationSpec {
  return {
    language: "JavaScript",
    level: "new-to-programming",
    projectGoal: "A greeter CLI",
    folder,
    platform: process.platform,
  };
}

const tempFolder = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cli-tutor-gen-")), "course");

describe("generation pipeline", () => {
  it("runs outline -> steps -> validate and produces a loadable course", async () => {
    const folder = tempFolder();
    const runner = new FakeGeneratorRunner();
    const events: GenerationEvent[] = [];

    await generateCourse(runner, specFor(folder), (e) => events.push(e));

    const course = loadCourse(folder);
    expect(course.manifest.id).toBe("js-greeter");

    const phases = [...new Set(events.map((e) => e.phase))];
    expect(phases).toEqual(["outline", "steps", "validate", "done"]);

    // Module phase must resume the outline session for context continuity.
    expect(runner.runs[1].opts.resumeSessionId).toBe("session-1");
    // Outline prompt carries the format contract and course parameters.
    expect(runner.runs[0].prompt).toContain("course format");
    expect(runner.runs[0].prompt).toContain("A greeter CLI");
  });

  it("repairs an invalid course and succeeds", async () => {
    const folder = tempFolder();
    const broken = "modules/01-basics/steps/02-default-name/step.md";
    const runner = new FakeGeneratorRunner({ breakFile: broken, repairWorks: true });

    await generateCourse(runner, specFor(folder), () => {});

    expect(fs.existsSync(path.join(folder, broken))).toBe(true);
    const repairRun = runner.runs.find((r) => r.prompt.includes("failed validation"));
    expect(repairRun).toBeDefined();
    expect(repairRun!.prompt).toContain("step.md");
  });

  it("gives up after max repair attempts with the problem list", async () => {
    const folder = tempFolder();
    const runner = new FakeGeneratorRunner({
      breakFile: "modules/01-basics/steps/02-default-name/step.md",
      repairWorks: false,
    });

    await expect(generateCourse(runner, specFor(folder), () => {})).rejects.toThrow(GenerationError);
    const repairRuns = runner.runs.filter((r) => r.prompt.includes("failed validation"));
    expect(repairRuns).toHaveLength(2);
  });

  it("fails fast when the agent produces no course.json", async () => {
    const folder = tempFolder();
    const runner: FakeGeneratorRunner = new FakeGeneratorRunner();
    // Sabotage: intercept the outline run to write nothing.
    runner.run = async (prompt, opts) => {
      runner.runs.push({ prompt, opts });
      return { text: "oops", isError: false, exitCode: 0 };
    };
    await expect(generateCourse(runner, specFor(folder), () => {})).rejects.toThrow(/course.json/);
  });
});
