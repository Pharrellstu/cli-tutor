export interface AgentDetection {
  id: string;
  name: string;
  installed: boolean;
  version?: string;
}

export interface GenerationSpec {
  language: string;
  level: "new-to-programming" | "knows-another-language" | "dabbled";
  /** e.g. "I know Python" — free text shown to the agent */
  background?: string;
  projectGoal: string;
  /** Absolute path of the (empty or new) course folder */
  folder: string;
  /** Learner's OS so setup instructions and commands match */
  platform: NodeJS.Platform;
}

export type GenerationPhase = "outline" | "steps" | "validate" | "done";

export interface GenerationEvent {
  phase: GenerationPhase;
  /** short human-readable status, e.g. "Writing module 2 of 5" */
  status: string;
  /** raw agent activity line for the collapsible log */
  detail?: string;
}

export interface RunResult {
  /** Final text result reported by the agent */
  text: string;
  sessionId?: string;
  isError: boolean;
  exitCode: number | null;
}

export interface RunOptions {
  cwd: string;
  /** Extra system prompt appended to the agent's default */
  systemPrompt?: string;
  /** Tool allowlist, adapter-specific format */
  allowedTools?: string[];
  /** Resume a previous session */
  resumeSessionId?: string;
  timeoutMs?: number;
}

/** Executes one headless agent run. The only thing adapters must implement. */
export interface AgentRunner {
  run(prompt: string, opts: RunOptions, onActivity?: (line: string) => void): Promise<RunResult>;
}

export interface TutorContext {
  courseTitle: string;
  stepTitle: string;
  lessonMarkdown: string;
  /** workspace-relative path -> content of files the learner is working on */
  files: Record<string, string>;
  lastTestOutput?: string;
  hintsAlreadySeen: string[];
  question: string;
}
