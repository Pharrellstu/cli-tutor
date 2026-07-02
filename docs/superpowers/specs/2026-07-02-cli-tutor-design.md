# CLI Tutor — Design Spec

**Date:** 2026-07-02 · **Status:** Approved (brainstorm + plan-mode review with Pharrell)

## What we're building

A local-first platform for learning programming languages, freeCodeCamp-style (linear, project-based, test-gated steps), but running on the learner's real machine. A CLI coding agent — Claude Code in v1 — generates the entire course into a folder the learner chooses, and powers a live Socratic tutor. Learners code in an embedded Monaco editor, use a real terminal, and advance by making real tests pass with real toolchains.

Distribution: `npx cli-tutor` → local server + web UI at localhost. No accounts, hosting, or database. Runtime AI runs on the learner's own agent/subscription.

## Decisions (with rationale)

| Decision | Choice | Why |
|---|---|---|
| Agent's role | Course generator + live tutor, invoked headlessly on the learner's machine | Zero runtime cost to us; learners already have agents installed |
| Delivery | Local CLI serves the web app (Jupyter model) | No hosting/auth/tunnel complexity in v1 |
| Code execution | Learner's own machine, real toolchains | The point: learn in a real dev environment |
| Editor | Embedded Monaco (all-in-one) | freeCodeCamp-style low friction |
| Help model | Progressive pre-written hints → live agent tutor | Encourages struggle before help; tutor is context-aware escalation |
| v1 scope | Full loop, Claude Code only; adapter interface for Codex/OpenCode/Gemini in v1.1 | Validate the novel loop fast; avoid 4-agent quirk hell |
| Frontend | Next.js; **design-first** — screens designed externally (Claude design / Google Stitch) from `docs/design/design-prompt.md` before any frontend code | Pharrell iterates on visuals independently while backend proceeds |

## Architecture

TypeScript monorepo (`packages/shared`, `packages/server`, `packages/web`):

- **CLI entry** (`npx cli-tutor`): starts the server, serves the production Next.js build, opens the browser.
- **Server** (Fastify + @fastify/websocket): sandboxed file API, node-pty terminal sessions, test runner, agent adapter, progress store.
- **Web** (Next.js): 7 screens — Home/Library, New Course Wizard, Generation, Setup Checklist, Course Syllabus, Learning Workspace (Monaco + xterm.js + lesson panel + hints/tutor), Course Complete.

**Security invariant:** every file API resolves against the active course folder and rejects escapes (`..`, absolute paths, symlinks out).

**State:** `progress.json` per course folder; `~/.cli-tutor/courses.json` registry for the library screen.

## Course format (agent ↔ player contract)

```
course.json       manifest: title, language, level, goal, required tools + verify commands, module/step index
setup.md          guided environment setup
modules/NN/steps/NN/{step.md, step.json, starter/}
workspace/        the one evolving project the learner builds
.tests/           per-step test scripts
progress.json     player-written
```

- One evolving project per course; a step passes when its `step.json` test command exits 0 in `workspace/`.
- `step.json` carries 2–3 progressive hints written at generation time.
- Setup is a first-class guided phase (per-OS install instructions + verify commands with ✅/❌).
- Entire format defined by a JSON Schema used in both generation prompts and post-generation validation.

## Agent integration

Adapter interface: `detect()` / `generate(spec, folder, onProgress)` / `tutor(context)`.

Generation is a phased pipeline of headless `claude -p` runs inside the course folder: (1) outline → (2) per-module lessons/starters/hints/tests — the agent must prove each test passes against its own reference solution, then reset to starter state → (3) schema + invariant validation with a repair loop (errors fed back to the agent, max 2 retries).

Tutor: `claude -p` with a Socratic system prompt + current step + relevant workspace files + failing test output + hints already seen; streamed; follow-ups via `--resume` per step.

Failure states: agent missing (install guide), unauthenticated (login guide), generation failure (retry with error context), tutor unavailable (hints still work).

## Testing strategy

Hand-written 3-step JS fixture course drives all player/runner tests without agent calls. Vitest unit tests (course loading, schema validation, exit-code handling, path-escape rejection). Adapter tested against recorded `claude -p` transcripts + one manual live smoke. Playwright E2E over the fixture course.

## Build order

0. Design-handoff prompt (`docs/design/design-prompt.md`) → Pharrell iterates externally.
1. Core engine (no UI): scaffold, schema, fixture course, file/progress APIs, PTY, test runner, CLI.
2. Agent pipeline: ClaudeCodeAdapter, generation + repair, setup checks, tutor.
3. Frontend from approved designs.
4. Playwright E2E, `npx` packaging, README.
