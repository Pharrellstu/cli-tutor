import fs from "node:fs";
import path from "node:path";
import { type CourseProgress, type LoadedCourse, validateProgress } from "@cli-tutor/shared";
import { orderedStepKeys } from "./courseLoader.js";

const PROGRESS_FILE = "progress.json";

export function loadProgress(course: LoadedCourse): CourseProgress {
  const file = path.join(course.rootDir, PROGRESS_FILE);
  if (fs.existsSync(file)) {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    if (validateProgress(raw)) return raw as CourseProgress;
    // Corrupt progress: start over rather than crash the whole course.
  }
  const fresh: CourseProgress = {
    courseId: course.manifest.id,
    startedAt: new Date().toISOString(),
    setupCompleted: false,
    currentStep: orderedStepKeys(course)[0] ?? null,
    completedSteps: [],
    stepStats: {},
  };
  saveProgress(course, fresh);
  return fresh;
}

export function saveProgress(course: LoadedCourse, progress: CourseProgress): void {
  const file = path.join(course.rootDir, PROGRESS_FILE);
  fs.writeFileSync(file, JSON.stringify(progress, null, 2) + "\n", "utf8");
}

/** A step may be viewed/run if it's already completed or is the current step. */
export function isStepUnlocked(progress: CourseProgress, key: string): boolean {
  return progress.currentStep === key || progress.completedSteps.includes(key);
}

function stats(progress: CourseProgress, key: string) {
  return (progress.stepStats[key] ??= { attempts: 0, hintsRevealed: 0 });
}

export function recordAttempt(course: LoadedCourse, progress: CourseProgress, key: string): void {
  stats(progress, key).attempts += 1;
  saveProgress(course, progress);
}

/** Returns the next hint for the step, or undefined when all are revealed. */
export function revealNextHint(
  course: LoadedCourse,
  progress: CourseProgress,
  key: string,
  totalHints: number,
): number | undefined {
  const s = stats(progress, key);
  if (s.hintsRevealed >= totalHints) return undefined;
  s.hintsRevealed += 1;
  saveProgress(course, progress);
  return s.hintsRevealed - 1;
}

/** Marks a step passed and advances currentStep (null when the course is done). */
export function completeStep(course: LoadedCourse, progress: CourseProgress, key: string): void {
  if (!progress.completedSteps.includes(key)) {
    progress.completedSteps.push(key);
    stats(progress, key).completedAt = new Date().toISOString();
  }
  const keys = orderedStepKeys(course);
  progress.currentStep = keys.find((k) => !progress.completedSteps.includes(k)) ?? null;
  saveProgress(course, progress);
}

export function markSetupCompleted(course: LoadedCourse, progress: CourseProgress): void {
  progress.setupCompleted = true;
  saveProgress(course, progress);
}
