import { describe, it, expect, beforeAll, afterAll } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FastifyInstance } from "fastify";
import { buildServer } from "../src/server.js";
import { tempCourseCopy, tempRegistryPath, SOLUTION_GREET_JS } from "./helpers.js";

const testDir = path.dirname(fileURLToPath(import.meta.url));

describe("server API: full learner flow", () => {
  let app: FastifyInstance;
  let courseDir: string;

  beforeAll(async () => {
    courseDir = tempCourseCopy();
    app = await buildServer({ registryPath: tempRegistryPath() });
  });
  afterAll(async () => {
    await app.close();
  });

  const step1 = "/api/courses/js-greeter/steps/01-basics/01-create-greet";
  const step2 = "/api/courses/js-greeter/steps/01-basics/02-default-name";

  it("registers a course", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/courses/register",
      payload: { path: courseDir },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().id).toBe("js-greeter");
  });

  it("rejects registering an invalid course with problems listed", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/courses/register",
      payload: { path: testDir },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().problems.length).toBeGreaterThan(0);
  });

  it("lists the course with progress summary", async () => {
    const res = await app.inject({ method: "GET", url: "/api/courses" });
    const course = res.json().courses[0];
    expect(course.id).toBe("js-greeter");
    expect(course.stepsTotal).toBe(3);
    expect(course.stepsCompleted).toBe(0);
  });

  it("returns the course detail with step lock states", async () => {
    const res = await app.inject({ method: "GET", url: "/api/courses/js-greeter" });
    const body = res.json();
    expect(body.manifest.title).toContain("Greeter");
    const steps = body.modules[0].steps;
    expect(steps[0]).toMatchObject({ current: true, unlocked: true, completed: false });
    expect(steps[1]).toMatchObject({ unlocked: false });
    expect(body.setup.completed).toBe(false);
  });

  it("runs setup checks and completes setup", async () => {
    const check = await app.inject({
      method: "POST",
      url: "/api/courses/js-greeter/setup/check",
      payload: { toolIndex: 0 },
    });
    expect(check.json().passed).toBe(true); // node --version
    const done = await app.inject({ method: "POST", url: "/api/courses/js-greeter/setup/complete" });
    expect(done.json().ok).toBe(true);
  });

  it("serves step 1 but locks step 2", async () => {
    const s1 = await app.inject({ method: "GET", url: step1 });
    expect(s1.statusCode).toBe(200);
    expect(s1.json().lesson).toContain("Your task");
    expect(s1.json().hintsTotal).toBe(3);
    expect(s1.json().hintsRevealed).toEqual([]);

    const s2 = await app.inject({ method: "GET", url: step2 });
    expect(s2.statusCode).toBe(403);
  });

  it("reveals hints progressively and refuses past the last", async () => {
    const h1 = await app.inject({ method: "POST", url: `${step1}/hints/reveal` });
    expect(h1.json()).toMatchObject({ index: 0, remaining: 2 });
    const h2 = await app.inject({ method: "POST", url: `${step1}/hints/reveal` });
    expect(h2.json()).toMatchObject({ index: 1, remaining: 1 });
    const h3 = await app.inject({ method: "POST", url: `${step1}/hints/reveal` });
    expect(h3.json()).toMatchObject({ index: 2, remaining: 0 });
    const h4 = await app.inject({ method: "POST", url: `${step1}/hints/reveal` });
    expect(h4.statusCode).toBe(409);

    const s1 = await app.inject({ method: "GET", url: step1 });
    expect(s1.json().hintsRevealed).toHaveLength(3);
  });

  it("fails tests against the starter code", async () => {
    const res = await app.inject({ method: "POST", url: `${step1}/run-tests` });
    const body = res.json();
    expect(body.passed).toBe(false);
    expect(body.stepCompleted).toBe(false);
    expect(body.output).toContain("✗");
  });

  it("reads and writes workspace files (sandboxed)", async () => {
    const tree = await app.inject({ method: "GET", url: "/api/courses/js-greeter/files/tree" });
    expect(tree.json().entries.map((e: { name: string }) => e.name)).toContain("greet.js");

    const escape = await app.inject({
      method: "GET",
      url: "/api/courses/js-greeter/files/content?path=../../etc/passwd",
    });
    expect(escape.statusCode).toBe(403);

    const write = await app.inject({
      method: "PUT",
      url: "/api/courses/js-greeter/files/content?path=workspace/greet.js",
      payload: { content: SOLUTION_GREET_JS },
    });
    expect(write.json().ok).toBe(true);

    const read = await app.inject({
      method: "GET",
      url: "/api/courses/js-greeter/files/content?path=workspace/greet.js",
    });
    expect(read.json().content).toBe(SOLUTION_GREET_JS);
  });

  it("passes step 1 with the solution and unlocks step 2", async () => {
    const res = await app.inject({ method: "POST", url: `${step1}/run-tests` });
    const body = res.json();
    expect(body.passed).toBe(true);
    expect(body.stepCompleted).toBe(true);
    expect(body.nextStep).toBe("01-basics/02-default-name");
    expect(body.courseCompleted).toBe(false);

    const s2 = await app.inject({ method: "GET", url: step2 });
    expect(s2.statusCode).toBe(200);
  });

  it("completes the whole course", async () => {
    const step3 = "/api/courses/js-greeter/steps/01-basics/03-cli-args";
    const r2 = await app.inject({ method: "POST", url: `${step2}/run-tests` });
    expect(r2.json().passed).toBe(true);
    const r3 = await app.inject({ method: "POST", url: `${step3}/run-tests` });
    expect(r3.json().passed).toBe(true);
    expect(r3.json().courseCompleted).toBe(true);

    const list = await app.inject({ method: "GET", url: "/api/courses" });
    expect(list.json().courses[0]).toMatchObject({ stepsCompleted: 3, completed: true });
  });

  it("re-running a completed step is allowed and stays completed", async () => {
    const res = await app.inject({ method: "POST", url: `${step1}/run-tests` });
    expect(res.json().passed).toBe(true);
    expect(res.json().courseCompleted).toBe(true);
  });

  it("tracks attempts and hints in progress stats", async () => {
    const res = await app.inject({ method: "GET", url: "/api/courses/js-greeter" });
    const stats = res.json().progress.stepStats["01-basics/01-create-greet"];
    expect(stats.attempts).toBeGreaterThanOrEqual(3);
    expect(stats.hintsRevealed).toBe(3);
    expect(stats.completedAt).toBeTruthy();
  });
});
