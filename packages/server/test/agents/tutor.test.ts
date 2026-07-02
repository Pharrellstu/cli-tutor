import { describe, it, expect } from "vitest";
import { TutorService } from "../../src/agents/tutor.js";
import { loadCourse } from "../../src/courseLoader.js";
import { tempCourseCopy } from "../helpers.js";
import { FakeTutorRunner } from "./fakeRunner.js";

describe("TutorService", () => {
  it("assembles full context on the first question and resumes after", async () => {
    const course = loadCourse(tempCourseCopy());
    const runner = new FakeTutorRunner();
    const tutor = new TutorService(runner);
    const deltas: string[] = [];

    const first = await tutor.ask(
      course,
      "01-basics",
      "01-create-greet",
      "Why does my test fail?",
      "✗ greet(\"Ada\") returned undefined",
      (t) => deltas.push(t),
    );
    expect(first.reply).toContain("return");
    expect(deltas.length).toBeGreaterThan(0);

    // First prompt carries lesson, learner code, test output, and question.
    const p1 = runner.runs[0];
    expect(p1.prompt).toContain("Your first function"); // lesson content
    expect(p1.prompt).toContain("module.exports = { greet }"); // learner file
    expect(p1.prompt).toContain("returned undefined"); // test output
    expect(p1.prompt).toContain("Why does my test fail?");
    expect(p1.opts.systemPrompt).toContain("NEVER write the full solution");
    expect(p1.opts.resumeSessionId).toBeUndefined();
    expect(p1.opts.allowedTools).toEqual(["Read", "Glob", "Grep"]);

    // Follow-up resumes the session and sends only the new question.
    await tutor.ask(course, "01-basics", "01-create-greet", "Can you elaborate?", undefined, () => {});
    const p2 = runner.runs[1];
    expect(p2.opts.resumeSessionId).toBe("tutor-session-1");
    expect(p2.prompt).toBe("Can you elaborate?");
  });
});
