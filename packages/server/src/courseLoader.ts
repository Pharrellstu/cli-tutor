import fs from "node:fs";
import path from "node:path";
import {
  type CourseManifest,
  type LoadedCourse,
  type ModuleManifest,
  type StepManifest,
  validateCourseManifest,
  validateModuleManifest,
  validateStepManifest,
  formatErrors,
} from "@cli-tutor/shared";

export class CourseValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid course:\n${problems.join("\n")}`);
    this.name = "CourseValidationError";
  }
}

function readJson(file: string, problems: string[]): unknown {
  if (!fs.existsSync(file)) {
    problems.push(`missing file: ${file}`);
    return undefined;
  }
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    problems.push(`invalid JSON in ${file}: ${(err as Error).message}`);
    return undefined;
  }
}

/**
 * Loads and fully validates a course folder. Collects every problem it can
 * find (schema violations, missing files/dirs) so the generation repair loop
 * gets a complete picture in one pass.
 */
export function validateCourseDir(rootDir: string): { course?: LoadedCourse; problems: string[] } {
  const problems: string[] = [];

  const manifestRaw = readJson(path.join(rootDir, "course.json"), problems);
  if (manifestRaw !== undefined && !validateCourseManifest(manifestRaw)) {
    problems.push(...formatErrors(validateCourseManifest).map((e) => `course.json ${e}`));
  }
  if (problems.length > 0) return { problems };
  const manifest = manifestRaw as CourseManifest;

  if (!fs.existsSync(path.join(rootDir, "setup.md"))) problems.push("missing file: setup.md");
  if (!fs.existsSync(path.join(rootDir, "workspace"))) problems.push("missing directory: workspace/");

  const modules: LoadedCourse["modules"] = [];
  for (const moduleDir of manifest.modules) {
    const moduleRoot = path.join(rootDir, "modules", moduleDir);
    const moduleRaw = readJson(path.join(moduleRoot, "module.json"), problems);
    if (moduleRaw === undefined) continue;
    if (!validateModuleManifest(moduleRaw)) {
      problems.push(...formatErrors(validateModuleManifest).map((e) => `${moduleDir}/module.json ${e}`));
      continue;
    }
    const moduleManifest = moduleRaw as ModuleManifest;

    const steps: LoadedCourse["modules"][number]["steps"] = [];
    for (const stepDir of moduleManifest.steps) {
      const stepRoot = path.join(moduleRoot, "steps", stepDir);
      const stepRaw = readJson(path.join(stepRoot, "step.json"), problems);
      if (!fs.existsSync(path.join(stepRoot, "step.md"))) {
        problems.push(`missing file: ${moduleDir}/steps/${stepDir}/step.md`);
      }
      if (stepRaw === undefined) continue;
      if (!validateStepManifest(stepRaw)) {
        problems.push(
          ...formatErrors(validateStepManifest).map((e) => `${moduleDir}/steps/${stepDir}/step.json ${e}`),
        );
        continue;
      }
      steps.push({ dir: stepDir, manifest: stepRaw as StepManifest });
    }
    modules.push({ dir: moduleDir, manifest: moduleManifest, steps });
  }

  if (problems.length > 0) return { problems };
  return { course: { rootDir: path.resolve(rootDir), manifest, modules }, problems };
}

/** Loads a course or throws CourseValidationError. */
export function loadCourse(rootDir: string): LoadedCourse {
  const { course, problems } = validateCourseDir(rootDir);
  if (!course) throw new CourseValidationError(problems);
  return course;
}

/** Ordered "moduleDir/stepDir" keys for the whole course. */
export function orderedStepKeys(course: LoadedCourse): string[] {
  return course.modules.flatMap((m) => m.steps.map((s) => `${m.dir}/${s.dir}`));
}

export function findStep(course: LoadedCourse, moduleDir: string, stepDir: string) {
  const mod = course.modules.find((m) => m.dir === moduleDir);
  const step = mod?.steps.find((s) => s.dir === stepDir);
  if (!mod || !step) return undefined;
  return { module: mod, step };
}
