#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildServer } from "./server.js";

const DEFAULT_PORT = 4321;

async function main() {
  const portArg = process.argv.indexOf("--port");
  const port = portArg !== -1 ? Number(process.argv[portArg + 1]) : DEFAULT_PORT;

  const registryArg = process.argv.indexOf("--registry");
  const registryPath = registryArg !== -1 ? process.argv[registryArg + 1] : undefined;

  const app = await buildServer({ registryPath });

  // Serve the built web UI when present (packages/web/out in the repo;
  // bundled alongside dist in the published package).
  const here = path.dirname(fileURLToPath(import.meta.url));
  const webRoots = [path.join(here, "web"), path.resolve(here, "../../web/out")];
  const webRoot = webRoots.find((p) => fs.existsSync(path.join(p, "index.html")));
  if (webRoot) {
    const { default: fastifyStatic } = await import("@fastify/static");
    await app.register(fastifyStatic, { root: webRoot });
  } else {
    console.warn("Web UI build not found — serving API only. Run: npm run build -w @cli-tutor/web");
  }

  await app.listen({ port, host: "127.0.0.1" });

  const url = `http://localhost:${port}`;
  console.log(`\n  CLI Tutor running at ${url}\n`);

  if (!process.argv.includes("--no-open")) {
    const { default: open } = await import("open");
    await open(url).catch(() => {
      /* browser open is best-effort */
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
