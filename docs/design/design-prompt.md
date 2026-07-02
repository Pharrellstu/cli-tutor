# CLI Tutor — UI Design Prompt

> How to use this file: paste the **Product Brief** + **Design Direction** + **Layout System** sections along with ONE screen section at a time into Claude design or Google Stitch. Each screen section is self-contained. Design the screens in the order listed — later screens reuse components established by earlier ones. Desktop-first: this app runs locally in the browser on a developer's machine; design at 1440×900, with graceful behavior down to 1280×800. No mobile screens needed.

---

## Product Brief

**CLI Tutor** is a local-first platform for learning programming languages by building real projects — like freeCodeCamp, but running on your actual computer with real files, a real terminal, and real toolchains.

How it works: the learner runs one command, a web app opens at localhost. They say what they want to learn ("Rust", "never used it, I know Python", "I want to build a CLI budget tracker"). Their own AI coding agent (e.g. Claude Code, already installed on their machine) generates a complete, structured course into a folder they choose: linear modules and steps, each step with a lesson, starter code, and a real test that must pass before they advance. They write code in the built-in editor, run commands in a built-in real terminal, and click "Run tests" to progress. When stuck they reveal progressive hints, and beyond that a live AI tutor (powered by the same local agent) sees their code and failing tests and coaches them Socratically.

**Audience:** developers and aspiring developers learning a new language. They're comfortable with code editors and terminals, or want to become so. This is a tool they run locally, not a SaaS website — no accounts, no sign-up, no pricing pages.

**Core loop (design everything to serve this):** read lesson → write code → run tests → fail → try again / hint / tutor → pass → satisfying advance → next step.

---

## Design Direction

**Personality:** a modern developer tool with a teacher's warmth. Think the craftsmanship of Linear, the terminal-native feel of Warp, the familiarity of VS Code — but friendlier: encouraging microcopy, satisfying progress moments, celebration when tests pass. Confident and calm, never childish or gamified-cute. No mascots.

- **Theme:** dark theme is the primary and default (learners live next to a terminal and editor; dark is home). Design dark-first; a light theme can be a variable swap later.
- **Typography:** a clean geometric sans for UI (e.g. Inter); a good monospace (e.g. JetBrains Mono) for code, file names, terminal, commands, and test output. Monospace is a visual signature of this product — use it deliberately for anything "machine".
- **Color:** neutral dark surfaces (not pure black; layered elevations). One confident accent color for primary actions and progress (designer's choice — suggest something in the teal/cyan/green family that reads "terminal"). Semantic colors: green = pass/complete, red = fail/error, amber = warning/in-progress, blue/violet = AI/tutor moments.
- **Density:** information-dense but breathable — like a well-configured IDE, not a marketing site. Cards and panels with subtle 1px borders and soft radii (6–10px). Minimal shadows.
- **Motion:** small and purposeful — state transitions, progress fills, a brief confetti/burst only when a step's tests pass and on course completion.
- **Iconography:** simple line icons (e.g. Lucide style). Status glyphs: ✓ complete, ● current, 🔒 locked (or padlock line icon).

---

## Layout System

- **App frame:** slim top bar present on every screen: product wordmark "CLI Tutor" left; on course screens a breadcrumb (Course name → Module); right side: connection status dot ("Local server · connected") and a settings gear. No user avatar (no accounts).
- **Screens 1–5 and 7** are centered-content pages (max-width ~1100px) inside the app frame.
- **Screen 6 (Learning Workspace)** is a full-bleed three-region IDE layout (detailed in its section).
- Consistent component library across screens: buttons (primary/secondary/ghost/destructive), cards, progress bars, badges, tabs, modals, toasts, code blocks, markdown text styles.

---

## Screen 1 — Home / Course Library

The launchpad. First thing a learner sees at localhost.

**Content:**
- Page heading: "Your courses" + primary button "＋ New course".
- Grid of course cards (2–3 per row). Each card: language badge (e.g. colored chip "Rust"), course title (e.g. "Build a CLI Budget Tracker in Rust"), one-line project description, progress bar with "14 / 42 steps", last-opened timestamp, and a "Continue" primary action. A subtle folder-path caption (monospace, truncated) showing where the course lives on disk.
- Card context menu (⋯): Open folder, Remove from library, Delete course.

**States to design:**
1. **Default** — 3–6 course cards, various progress.
2. **First-run empty state** — hero moment. Headline like "Learn any language by building something real." Three-step visual explainer: ① Pick a language → ② Your AI agent builds your course → ③ Build the project, step by step. Primary CTA "Create your first course". Small caption: "Runs entirely on your computer. Uses the coding agent you already have."
3. **Card with completed course** — 100% bar, "Completed ✓" badge, action becomes "Review".

---

## Screen 2 — New Course Wizard

A focused, multi-step modal-or-page flow (4 steps, progress indicated by a slim stepper at top). One question per step, generous whitespace, keyboard-friendly. Secondary "Back" always available.

**Step A — Language:** "What do you want to learn?" Grid of popular language tiles (Python, JavaScript, TypeScript, Rust, Go, Java, C#, SQL…) each with logo + name, plus a free-text "Something else…" input.

**Step B — Experience:** "How much do you know?" Three large selectable cards: "Brand new to programming" / "I know another language" (with a small input: which one?) / "I've dabbled in {language}".

**Step C — Project goal:** "What should we build?" Three AI-suggested project cards (title + 2-line description + difficulty chip + estimated steps), visibly generated for the chosen language/level, plus a "Describe your own project…" textarea option. Include a subtle "↻ More ideas" ghost button.

**Step D — Location & agent:** two blocks.
- *Course folder:* folder-path input (monospace) with "Browse…" button; caption "Your course and all its code will live here."
- *Coding agent:* detected-agent card. States: **found** (logo, "Claude Code · detected ✓", version, "will generate your course"); **not found** (amber card: "No coding agent found" + short install instruction with a copyable `npm install -g @anthropic-ai/claude-code` command + "Re-check" button); **found but not signed in** (amber: "Claude Code found, but not signed in" + copyable `claude` command instruction + "Re-check").
- Final primary CTA: "Generate my course".

---

## Screen 3 — Generation Screen

Full-screen focused state while the agent builds the course (can take a few minutes). This screen must make waiting feel alive and trustworthy.

**Content:**
- Centered column. Title: "Building your course…" with the course goal echoed ("A CLI budget tracker in Rust — for someone who knows Python").
- **Phase checklist**, vertical, each row with status icon + label + live status text:
  1. Designing your curriculum (outline)
  2. Writing lessons & starter code (shows "Module 2 of 5 · Step 8…")
  3. Creating and verifying tests ("proving every exercise is solvable")
  4. Final checks (validating course structure)
  Completed = green check; active = animated spinner + accent; pending = dimmed.
- A collapsible monospace **live log strip** ("Show details") streaming terse agent activity lines.
- Encouraging rotating captions ("Good courses take a moment — every test is verified against a working solution.").

**States:**
1. **In progress** (as above).
2. **Success handoff** — brief full-state: big check, "Your course is ready", course title card, primary "Start course →".
3. **Failure** — red-tinted panel: "Generation hit a snag at: Creating tests", collapsible error details (monospace), primary "Retry (we'll tell the agent what went wrong)", secondary "Start over".

---

## Screen 4 — Setup Checklist

Guided environment setup before the first lesson. Reassuring, not intimidating.

**Content:**
- Title: "Let's set up your machine" + caption "This course needs a few tools. We'll check everything for you."
- Vertical list of **tool cards**. Each: tool name + version requirement ("Rust ≥ 1.75"), short "why you need it" line, collapsible per-OS install instructions with copyable command blocks (monospace), and a right-aligned "Check" button with status.
- Card states: **unchecked** (neutral, "Check" button), **checking** (spinner), **passed** (green border/check + detected version "rustc 1.79.0 ✓"), **failed** (red, "Not found" + the install instructions auto-expanded + "Check again").
- Sticky footer bar: overall progress ("2 of 3 tools ready") and primary CTA "Start course →" which is disabled until all green; also a small "Skip checks (not recommended)" ghost link.

---

## Screen 5 — Course Overview / Syllabus

The table of contents for one course; the screen between Home and the Workspace.

**Content:**
- Header block: language chip, course title, project description ("You're building: a CLI budget tracker that stores expenses in JSON and prints monthly reports"), overall progress bar + "14 / 42 steps · ~6h left", primary "Continue → Step 15: Reading files".
- **Module accordion list** below: each module row = number, title, one-line summary, step-count + per-module progress ring. Expanded module shows its steps as rows: status glyph (✓ done / ● current / 🔒 locked), step number + title, and for done steps a subtle "revisit" affordance. Locked steps are dimmed and non-clickable with a tooltip "Pass the previous step to unlock".
- Right rail (or footer strip): "Course info" card — folder path (monospace, "Open folder" link), created date, generated-by agent badge, "Setup checklist ✓ passed" link back to Screen 4.

**States:** in-progress course (mix of done/current/locked); fresh course (everything locked but step 1); fully completed (all green + "Review any step").

---

## Screen 6 — Learning Workspace  ⭐ the heart of the product (~90% of time)

Full-bleed IDE-style layout, three regions. Design this screen with the most care; include all sub-states.

**Layout:**
- **Left panel (~340px, collapsible): Lesson panel.**
  - Top: step context — "Module 3 · Step 15 of 42" + slim step progress bar; prev/next arrows (next disabled until passed); a "syllabus" icon-button returning to Screen 5.
  - Body: the lesson in rendered markdown (headings, prose, inline code, code blocks with copy buttons, callout blocks for "Note"/"Goal"). Ends with a clear **"Your task"** callout card stating exactly what must be done to pass.
  - Bottom, pinned: **Hints & help block** (see below).
- **Center (flexible): Editor.**
  - Slim file-tab bar; Monaco-style code editor (dark, monospace, line numbers).
  - Collapsible **file tree** strip on its left edge (workspace files; modified-dot indicators).
- **Bottom panel (~260px, resizable, spans center width): tabs "Terminal" and "Tests".**
  - *Terminal tab:* real shell (xterm look), monospace, cursor block, scrollback.
  - *Tests tab:* test output console + status header.
- **Action bar** (top-right of the editor region or floating above bottom panel): primary button **"▶ Run tests"** (with keyboard shortcut hint, e.g. Ctrl+Enter).

**Hints & help block (in lesson panel):**
- Collapsed default: "Stuck? Get a hint" ghost button with "3 hints available".
- Hint 1 revealed → shows hint text in a subtle card, button becomes "Another hint (2 left)".
- After all hints: violet-tinted card "Still stuck? **Ask your tutor** — it can see your code and your test results." → opens tutor panel.

**Tutor slide-over (overlays right side, ~400px):**
- Header: "Tutor" + AI badge ("Powered by Claude Code on your machine") + close ✕.
- Chat thread: learner bubbles right, tutor left; tutor messages render markdown + code snippets; streaming state (typing shimmer). First message is auto-context: "I can see you're on *Step 15: Reading files* and your last test run failed. Want to talk through it?"
- Composer at bottom; small disclaimer "Your tutor guides — it won't write the answer for you."

**States to design for this screen:**
1. **Reading/coding** (default; tests not yet run — Tests tab shows neutral "Run tests to check your work").
2. **Tests running** (Run button → spinner "Running…"; Tests tab streaming output).
3. **Tests failed** — Tests tab active with red header "✗ 2 of 3 checks failed", readable monospace failure output, gentle encouragement line ("Close — check how you're opening the file"). Run button back to normal.
4. **Tests passed** — green header "✓ All checks passed", brief confetti/burst, an inline success card "Step complete!" with primary "Next step →".
5. **Hints partially revealed.**
6. **Tutor panel open, response streaming.**

---

## Screen 7 — Course Complete

Celebration + closure.

**Content:**
- Full-page celebratory state (restrained confetti): "You built it. 🎉" + course title.
- **Project recap card:** what they built, language, module list all-green.
- **Stats row:** steps completed, total time, hints used, tutor chats — presented warmly, not judgmentally.
- **What's next:** 2–3 suggested follow-up course cards ("Level up: async Rust", "New language: Go") each with a "Generate this course" action; plus "Open your project folder" secondary and a ghost "Back to library".

---

## Component inventory (for a consistent kit)

Buttons (primary/secondary/ghost/destructive, with loading states) · course card · language chip/badge · progress bar + progress ring · stepper · selectable option card · folder-path input (monospace) · copyable command block · tool-check card · phase-checklist row · module accordion row · step row with status glyph · markdown text styles (incl. callout + "Your task" card) · file tabs · file tree row · terminal panel · test-output console with pass/fail header · hint card · tutor chat bubbles + composer · toast · modal · empty states.
