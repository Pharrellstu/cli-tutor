import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { loadCourse, validateCourseDir, orderedStepKeys } from "../src/courseLoader.js";
import { FIXTURE_COURSE, tempCourseCopy } from "./helpers.js";

describe("courseLoader", () => {
  it("loads the fixture course", () => {
    const course = loadCourse(FIXTURE_COURSE);
    expect(course.manifest.id).toBe("js-greeter");
    expect(course.modules).toHaveLength(1);
    expect(course.modules[0].steps).toHaveLength(3);
    expect(orderedStepKeys(course)).toEqual([
      "01-basics/01-create-greet",
      "01-basics/02-default-name",
      "01-basics/03-cli-args",
    ]);
  });

  it("collects problems for a broken course", () => {
    const dir = tempCourseCopy();
    // Break it: remove a lesson file and corrupt a step manifest.
    fs.rmSync(path.join(dir, "modules/01-basics/steps/02-default-name/step.md"));
    fs.writeFileSync(
      path.join(dir, "modules/01-basics/steps/03-cli-args/step.json"),
      JSON.stringify({ title: "no test field", filesToOpen: [], hints: ["h"] }),
    );
    const { course, problems } = validateCourseDir(dir);
    expect(course).toBeUndefined();
    expect(problems.some((p) => p.includes("step.md"))).toBe(true);
    expect(problems.some((p) => p.includes("03-cli-args/step.json"))).toBe(true);
  });

  it("rejects a manifest with a bad schema", () => {
    const dir = tempCourseCopy();
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "course.json"), "utf8"));
    manifest.level = "expert-hacker";
    delete manifest.projectGoal;
    fs.writeFileSync(path.join(dir, "course.json"), JSON.stringify(manifest));
    const { course, problems } = validateCourseDir(dir);
    expect(course).toBeUndefined();
    expect(problems.length).toBeGreaterThan(0);
  });
});
