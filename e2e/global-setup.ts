import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { E2E_BASE_URL, E2E_COURSE_ID, E2E_PORT } from "./constants";

// Playwright transpiles config/global-setup files to CommonJS, where
// __dirname is provided by the loader itself — no import.meta needed.
const repoRoot = path.resolve(__dirname, "..");

async function waitForHealth(url: string, timeoutMs = 20_000): Promise<void> {
  const start = Date.now();
  let lastError: unknown;
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server did not become healthy at ${url}: ${String(lastError)}`);
}

/**
 * Spins up a real CLI Tutor server (via the built CLI) against an isolated
 * temp copy of the fixture course + a temp registry, so the E2E run never
 * touches fixtures/js-greeter or the real ~/.cli-tutor registry.
 */
export default async function globalSetup() {
  const cliPath = path.join(repoRoot, "packages", "server", "dist", "cli.js");
  if (!fs.existsSync(cliPath)) {
    throw new Error(
      `Server build not found at ${cliPath}. Run: npx tsc -b packages/shared packages/server`,
    );
  }
  const webIndex = path.join(repoRoot, "packages", "web", "out", "index.html");
  if (!fs.existsSync(webIndex)) {
    throw new Error(
      `Web build not found at ${webIndex}. Run: npm run build -w @cli-tutor/web`,
    );
  }

  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "cli-tutor-e2e-"));
  const coursePath = path.join(tmpBase, E2E_COURSE_ID);
  fs.cpSync(path.join(repoRoot, "fixtures", "js-greeter"), coursePath, { recursive: true });

  // Reset the copy to a deterministic "just started" state regardless of
  // whatever local progress/edits live in the source fixture.
  fs.writeFileSync(
    path.join(coursePath, "progress.json"),
    JSON.stringify(
      {
        courseId: E2E_COURSE_ID,
        startedAt: new Date().toISOString(),
        setupCompleted: true,
        currentStep: "01-basics/01-create-greet",
        completedSteps: [],
        stepStats: {},
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );
  fs.copyFileSync(
    path.join(coursePath, "modules", "01-basics", "steps", "01-create-greet", "starter", "greet.js"),
    path.join(coursePath, "workspace", "greet.js"),
  );

  const registryPath = path.join(tmpBase, "registry.json");

  const serverProcess: ChildProcess = spawn(
    process.execPath,
    [cliPath, "--port", String(E2E_PORT), "--no-open", "--registry", registryPath],
    { stdio: "inherit" },
  );

  const serverExited = new Promise<never>((_, reject) => {
    serverProcess.once("exit", (code) => reject(new Error(`Server exited early with code ${code}`)));
  });

  await Promise.race([waitForHealth(`${E2E_BASE_URL}/api/health`), serverExited]).catch((err) => {
    serverProcess.kill();
    throw err;
  });

  const registerRes = await fetch(`${E2E_BASE_URL}/api/courses/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: coursePath }),
  });
  if (!registerRes.ok) {
    serverProcess.kill();
    throw new Error(`Failed to register E2E course: ${registerRes.status} ${await registerRes.text()}`);
  }

  return async () => {
    serverProcess.kill();
    fs.rmSync(tmpBase, { recursive: true, force: true });
  };
}
