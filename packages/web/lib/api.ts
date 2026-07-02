/**
 * In production the Next export is served by the CLI's Fastify server, so
 * relative /api URLs hit the same origin. In `next dev` (port 3000) we talk
 * straight to the API server on 4321.
 */
function isDev(): boolean {
  return typeof window !== "undefined" && window.location.port === "3000";
}

export function apiUrl(path: string): string {
  return isDev() ? `http://localhost:4321${path}` : path;
}

export function wsUrl(path: string): string {
  if (isDev()) return `ws://localhost:4321${path}`;
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}${path}`;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(path), {
    // Only claim a JSON body when there is one — Fastify 400s otherwise.
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

// ---- API response shapes (mirror @cli-tutor/server routes) ----

export interface CourseCard {
  id: string;
  path: string;
  title?: string;
  language?: string;
  projectGoal?: string;
  stepsTotal?: number;
  stepsCompleted?: number;
  completed?: boolean;
  lastOpenedAt?: string;
  error?: string;
}

export interface StepRef {
  dir: string;
  title: string;
  key: string;
  completed: boolean;
  current: boolean;
  unlocked: boolean;
}

export interface CourseDetail {
  manifest: {
    id: string;
    title: string;
    language: string;
    projectGoal: string;
    description: string;
    tools: Array<{
      name: string;
      checkCommand: string;
      minVersion?: string;
      why: string;
      install: { windows: string; macos: string; linux: string };
    }>;
  };
  modules: Array<{ dir: string; title: string; summary: string; steps: StepRef[] }>;
  setup: { completed: boolean; setupMd: string };
  progress: {
    currentStep: string | null;
    completedSteps: string[];
    stepStats: Record<string, { attempts: number; hintsRevealed: number; completedAt?: string }>;
  };
}

export interface StepDetail {
  key: string;
  title: string;
  lesson: string;
  filesToOpen: string[];
  hintsTotal: number;
  hintsRevealed: string[];
  completed: boolean;
}

export interface TestRunResponse {
  passed: boolean;
  output: string;
  durationMs: number;
  stepCompleted: boolean;
  nextStep: string | null;
  courseCompleted: boolean;
}

export interface AgentInfo {
  id: string;
  name: string;
  installed: boolean;
  version?: string;
}

export interface JobSnapshot {
  status: "running" | "succeeded" | "failed";
  events: Array<{ phase: string; status: string; detail?: string }>;
  error?: { message: string; problems: string[] };
  courseId?: string;
}
