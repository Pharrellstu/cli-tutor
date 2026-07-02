import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { buildServer } from "../../src/server.js";
import { tempRegistryPath } from "../helpers.js";
import { FakeGeneratorRunner } from "./fakeRunner.js";

describe("generation API", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildServer({ registryPath: tempRegistryPath(), runner: new FakeGeneratorRunner() });
  });
  afterAll(async () => {
    await app.close();
  });

  it("validates the generate request body", async () => {
    const res = await app.inject({ method: "POST", url: "/api/generate", payload: { language: "Go" } });
    expect(res.statusCode).toBe(400);

    const rel = await app.inject({
      method: "POST",
      url: "/api/generate",
      payload: {
        language: "Go",
        level: "dabbled",
        projectGoal: "x",
        folder: "relative/path",
      },
    });
    expect(rel.statusCode).toBe(400);
    expect(rel.json().error).toContain("absolute");
  });

  it("runs a job to completion and registers the course", async () => {
    const folder = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cli-tutor-api-gen-")), "course");
    const res = await app.inject({
      method: "POST",
      url: "/api/generate",
      payload: {
        language: "JavaScript",
        level: "new-to-programming",
        projectGoal: "A greeter CLI",
        folder,
      },
    });
    expect(res.statusCode).toBe(202);
    const { jobId } = res.json();

    let job: { status: string; courseId?: string; events: unknown[] } | undefined;
    for (let i = 0; i < 100; i++) {
      const poll = await app.inject({ method: "GET", url: `/api/generate/${jobId}` });
      job = poll.json();
      if (job!.status !== "running") break;
      await new Promise((r) => setTimeout(r, 50));
    }
    expect(job!.status).toBe("succeeded");
    expect(job!.courseId).toBe("js-greeter");
    expect(job!.events.length).toBeGreaterThan(0);

    const list = await app.inject({ method: "GET", url: "/api/courses" });
    expect(list.json().courses.map((c: { id: string }) => c.id)).toContain("js-greeter");
  });

  it("404s on unknown jobs", async () => {
    const res = await app.inject({ method: "GET", url: "/api/generate/nope" });
    expect(res.statusCode).toBe(404);
  });

  it("reports agent detection", async () => {
    const res = await app.inject({ method: "GET", url: "/api/agents" });
    expect(res.json().agents[0].id).toBe("claude-code");
  });
});
