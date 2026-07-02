import crypto from "node:crypto";
import { generateCourse, GenerationError } from "./pipeline.js";
import type { AgentRunner, GenerationEvent, GenerationSpec } from "./types.js";
import { loadCourse } from "../courseLoader.js";
import type { Registry } from "../registry.js";

export interface GenerationJob {
  id: string;
  spec: GenerationSpec;
  status: "running" | "succeeded" | "failed";
  events: GenerationEvent[];
  error?: { message: string; problems: string[] };
  /** Set on success, once the course is registered */
  courseId?: string;
}

type Listener = (e: GenerationEvent | { done: true }) => void;

/** In-memory store of generation jobs with buffered event replay. */
export class JobStore {
  private jobs = new Map<string, GenerationJob>();
  private listeners = new Map<string, Set<Listener>>();

  constructor(
    private readonly runner: AgentRunner,
    private readonly registry: Registry,
  ) {}

  start(spec: GenerationSpec): GenerationJob {
    const job: GenerationJob = {
      id: crypto.randomUUID(),
      spec,
      status: "running",
      events: [],
    };
    this.jobs.set(job.id, job);

    void generateCourse(this.runner, spec, (e) => this.emit(job, e))
      .then(() => {
        const course = loadCourse(spec.folder);
        this.registry.register(course.manifest.id, spec.folder);
        job.courseId = course.manifest.id;
        job.status = "succeeded";
      })
      .catch((err: unknown) => {
        job.status = "failed";
        job.error = {
          message: err instanceof Error ? err.message : String(err),
          problems: err instanceof GenerationError ? err.problems : [],
        };
      })
      .finally(() => {
        for (const l of this.listeners.get(job.id) ?? []) l({ done: true });
        this.listeners.delete(job.id);
      });

    return job;
  }

  get(id: string): GenerationJob | undefined {
    return this.jobs.get(id);
  }

  /** Replays buffered events, then streams live ones. Returns unsubscribe. */
  subscribe(id: string, listener: Listener): (() => void) | undefined {
    const job = this.jobs.get(id);
    if (!job) return undefined;
    for (const e of job.events) listener(e);
    if (job.status !== "running") {
      listener({ done: true });
      return () => {};
    }
    const set = this.listeners.get(id) ?? new Set();
    set.add(listener);
    this.listeners.set(id, set);
    return () => set.delete(listener);
  }

  private emit(job: GenerationJob, e: GenerationEvent): void {
    job.events.push(e);
    for (const l of this.listeners.get(job.id) ?? []) l(e);
  }
}
