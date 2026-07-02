/** Course format version this build understands. */
export const COURSE_FORMAT_VERSION = 1;

export type ExperienceLevel = "new-to-programming" | "knows-another-language" | "dabbled";

export interface ToolRequirement {
  /** Display name, e.g. "Rust" */
  name: string;
  /** Command that exits 0 when the tool is ready, e.g. "rustc --version" */
  checkCommand: string;
  /** Optional human-readable minimum version, informational only */
  minVersion?: string;
  /** One line: why the course needs it */
  why: string;
  /** Per-OS install instructions (markdown, may include commands) */
  install: {
    windows: string;
    macos: string;
    linux: string;
  };
}

/** course.json — the course manifest at the root of a course folder. */
export interface CourseManifest {
  formatVersion: number;
  /** Stable slug, e.g. "rust-budget-tracker" */
  id: string;
  title: string;
  language: string;
  level: ExperienceLevel;
  /** What the learner is building, one sentence */
  projectGoal: string;
  description: string;
  /** Adapter id that generated the course, e.g. "claude-code" */
  generatedBy: string;
  createdAt: string;
  tools: ToolRequirement[];
  /** Ordered module directory names under modules/ */
  modules: string[];
}

/** modules/NN-name/module.json */
export interface ModuleManifest {
  title: string;
  summary: string;
  /** Ordered step directory names under this module's steps/ */
  steps: string[];
}

/** modules/NN/steps/NN/step.json */
export interface StepManifest {
  title: string;
  /**
   * Command whose exit code decides pass/fail. Runs with cwd = <course>/workspace
   * unless cwd overrides it (path relative to the course root).
   */
  test: {
    command: string;
    cwd?: string;
    /** Max run time in ms; default applied by the runner */
    timeoutMs?: number;
  };
  /** Workspace-relative files the editor should open for this step */
  filesToOpen: string[];
  /** 2-3 progressive hints, mildest first */
  hints: string[];
}

/** progress.json — written by the player, lives in the course folder. */
export interface CourseProgress {
  courseId: string;
  startedAt: string;
  setupCompleted: boolean;
  /** "moduleDir/stepDir" of the step the learner is on; null once course completed */
  currentStep: string | null;
  /** "moduleDir/stepDir" keys in completion order */
  completedSteps: string[];
  stepStats: Record<
    string,
    {
      attempts: number;
      hintsRevealed: number;
      completedAt?: string;
    }
  >;
}

/** A fully loaded course: manifests resolved and ordered. */
export interface LoadedCourse {
  rootDir: string;
  manifest: CourseManifest;
  modules: Array<{
    dir: string;
    manifest: ModuleManifest;
    steps: Array<{
      dir: string;
      manifest: StepManifest;
    }>;
  }>;
}

/** ~/.cli-tutor/courses.json */
export interface CourseRegistry {
  courses: Array<{
    id: string;
    path: string;
    lastOpenedAt?: string;
  }>;
}

/** Step address used throughout APIs: "moduleDir/stepDir". */
export function stepKey(moduleDir: string, stepDir: string): string {
  return `${moduleDir}/${stepDir}`;
}
