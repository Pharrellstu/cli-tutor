# CLI Tutor

CLI Tutor is a local-first tool for learning a language or framework by building a real, small project instead of following generic tutorials. You describe what you want to build, your own coding agent (Claude Code) generates a step-by-step course into a folder on disk, and you work through it in a browser-based editor with a real terminal and real tests gating each step.

Everything runs on your machine: the course files, the test runner, the terminal, and the agent calls all stay local.

## Quickstart

```
npx cli-tutor
```

This starts a local server and opens `http://localhost:4321` in your browser. From there:

1. Pick a language, your experience level, and a project to build.
2. Your coding agent (Claude Code) generates a course into a folder you choose.
3. Work through the course: read each step, edit code in the built-in editor or your own terminal, and run the step's tests until they pass.

Pass `--port <n>` to use a different port, or `--no-open` to skip opening a browser tab.

## How it works

- **Generation**: `POST /api/generate` hands your language, level, and project goal to Claude Code, which writes a course (a `course.json` manifest, modules, steps, starter code, and hidden tests) into an empty folder.
- **Learning**: the web UI reads the course, shows the current step's lesson, and opens the relevant files in a Monaco editor next to a real terminal (a PTY, not a simulation) rooted in the course's `workspace/` directory.
- **Testing**: "run tests" executes the step's real test command (e.g. `node ../.tests/step-01.test.js`) against your workspace files and reports pass/fail with output — no proxying through an LLM's judgment. Passing unlocks the next step; progress is written to `progress.json` in the course folder.
- **Help**: each step has a few progressive hints, and a Socratic tutor (also backed by Claude Code) is available once you've used them, so it nudges rather than hands over the answer.

## Requirements

- Node.js 20 or newer
- [Claude Code](https://claude.com/claude-code) installed and authenticated — it's what generates courses and powers the tutor. CLI Tutor detects it via `GET /api/agents`.

## Development

This is an npm workspaces monorepo:

```
packages/shared   course types + JSON Schema validation (ajv)
packages/server   Fastify API, sandboxed test runner, PTY terminal, agent pipeline, CLI entry
packages/web      Next.js 15 app (static export), served by the server
fixtures/         a small fixture course used by the test suites
e2e/              Playwright end-to-end spec
```

Install dependencies once at the repo root (`npm install`), then:

```
npm test          # unit/integration tests (Vitest) — packages/*/test
npm run test:e2e  # Playwright E2E against a temp copy of the fixture course
npm run build     # typecheck + build shared, server (bundled), and web
npm start         # run the built CLI (packages/server/dist/cli.js)
npm run dev       # run the server against source with --experimental-strip-types
```

`npm run build` type-checks `packages/shared` and `packages/server` with `tsc -b`, builds the web UI (`next build`, static export to `packages/web/out`), then bundles the server's CLI and library entry points with esbuild — inlining the workspace-only `@cli-tutor/shared` package and copying `packages/web/out` into `packages/server/dist/web` — so the resulting `packages/server` package is self-contained and installable on its own (verify with `npm pack -w cli-tutor`).

The E2E suite (`e2e/global-setup.ts`) copies `fixtures/js-greeter` into a temp directory, resets its progress and starter file to a known state, starts the built CLI with `--registry <temp-file>` against a free port, and registers the copy via `POST /api/courses/register` — it never touches the real fixture or your `~/.cli-tutor` registry.

## Course format

A course is a plain folder: `course.json` at the root describes the language, project goal, tool requirements, and ordered modules; each module has a `module.json` and `steps/*/step.json`; each step names its test command, the files to open, and its hints. See `packages/shared/src/types.ts` for the exact shapes and `fixtures/js-greeter` for a complete example. The full design, including the agent pipeline and API surface, is documented in `docs/superpowers/specs/2026-07-02-cli-tutor-design.md`.
