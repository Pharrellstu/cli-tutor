import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const FIXTURE_COURSE = path.resolve(__dirname, "../../../fixtures/js-greeter");

/**
 * Copies the fixture course into a fresh temp dir so tests never mutate it.
 * The copy is reset to the pristine "just started" state (step-1 starter in
 * workspace/, no progress.json) so local experimentation in the real fixture
 * folder — e.g. solving steps through the app — can't break the suite.
 */
export function tempCourseCopy(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cli-tutor-course-"));
  fs.cpSync(FIXTURE_COURSE, dir, { recursive: true });
  fs.rmSync(path.join(dir, "progress.json"), { force: true });
  fs.cpSync(
    path.join(dir, "modules", "01-basics", "steps", "01-create-greet", "starter"),
    path.join(dir, "workspace"),
    { recursive: true },
  );
  return dir;
}

export function tempRegistryPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cli-tutor-reg-"));
  return path.join(dir, "courses.json");
}

/** The known-good solution for the fixture course's final state. */
export const SOLUTION_GREET_JS = `function greet(name = "world") {
  return \`Hello, \${name}!\`;
}

module.exports = { greet };

console.log(greet(process.argv[2]));
`;
