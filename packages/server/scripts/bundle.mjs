// Produces the artifact that actually ships in the npm tarball.
//
// `tsc -b` (run before this script) type-checks everything and is what
// `npm start` / local dev use inside the monorepo, where `@cli-tutor/shared`
// resolves through the npm-workspaces symlink in node_modules. That symlink
// doesn't exist once this package is packed and installed on its own, so we
// re-bundle the two entry points with esbuild, inlining `@cli-tutor/shared`
// (a workspace-only package that is never published) while keeping real npm
// dependencies external so they're installed normally from the registry.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(here, "..");
const repoRoot = path.resolve(pkgRoot, "../..");

const external = [
  "@fastify/cors",
  "@fastify/static",
  "@fastify/websocket",
  "@lydell/node-pty",
  "execa",
  "fastify",
  "open",
  "ws",
];

const shared = {
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  sourcemap: true,
  external,
  logLevel: "info",
};

await build({
  // src/cli.ts already starts with a `#!/usr/bin/env node` shebang; esbuild
  // preserves an entry file's existing shebang automatically, so no banner
  // is needed here (adding one would duplicate it).
  ...shared,
  entryPoints: [path.join(pkgRoot, "src/cli.ts")],
  outfile: path.join(pkgRoot, "dist/cli.js"),
});

await build({
  ...shared,
  entryPoints: [path.join(pkgRoot, "src/index.ts")],
  outfile: path.join(pkgRoot, "dist/index.js"),
});

// Bundle the web UI alongside dist so the CLI can serve it without the
// monorepo's packages/web/out layout being present.
const webOut = path.join(repoRoot, "packages/web/out");
const webDest = path.join(pkgRoot, "dist/web");
if (fs.existsSync(webOut)) {
  fs.rmSync(webDest, { recursive: true, force: true });
  fs.cpSync(webOut, webDest, { recursive: true });
  console.log(`[bundle] copied web UI -> ${path.relative(repoRoot, webDest)}`);
} else {
  console.warn(
    "[bundle] packages/web/out not found — dist/web will be missing. Run: npm run build -w @cli-tutor/web",
  );
}
