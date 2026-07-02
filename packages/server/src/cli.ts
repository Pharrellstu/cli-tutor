#!/usr/bin/env node
import { buildServer } from "./server.js";

const DEFAULT_PORT = 4321;

async function main() {
  const portArg = process.argv.indexOf("--port");
  const port = portArg !== -1 ? Number(process.argv[portArg + 1]) : DEFAULT_PORT;

  const app = await buildServer();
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
