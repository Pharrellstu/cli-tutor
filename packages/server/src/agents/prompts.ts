import type { GenerationSpec } from "./types.js";

/** The course-format contract given to the generating agent, phase by phase. */
export const COURSE_FORMAT_SPEC = `# CLI Tutor course format (format version 1)

You are generating a course for CLI Tutor, a freeCodeCamp-style local learning
platform. The learner builds ONE evolving project across linear steps; each step
is passed when its test command exits 0. Produce these files in the current
directory (the course root):

- course.json — {"formatVersion":1,"id":<kebab-slug>,"title","language","level",
  "projectGoal","description","generatedBy":"claude-code","createdAt":<ISO date>,
  "tools":[{"name","checkCommand","minVersion"?,"why",
    "install":{"windows","macos","linux"}}],
  "modules":[<ordered module directory names>]}
- setup.md — short friendly guide to the tools this course needs and why.
- modules/<NN-name>/module.json — {"title","summary","steps":[<ordered step dir names>]}
- modules/<NN-name>/steps/<NN-name>/step.md — the lesson (markdown). Teach the
  concept, show a NEAR example (never the literal answer), and end with a
  "> **Your task**" blockquote stating exactly what must be done to pass.
- modules/<NN-name>/steps/<NN-name>/step.json —
  {"title","test":{"command",<optional "timeoutMs">},"filesToOpen":[...],
   "hints":[2-3 progressive hints, mildest first, last one nearly gives it away]}
- modules/<NN-name>/steps/<NN-name>/starter/ — files copied into workspace/ when
  the step begins (only files that CHANGE at this step).
- workspace/ — the learner's project, seeded to the state expected at step 1.
- .tests/ — one test script per step. Test commands run with cwd = workspace/,
  so reference scripts as e.g. "node ../.tests/step-01.test.js". Tests must be
  deterministic, fast (<30s), need no network, and print a clear ✓/✗ line per
  check so failures teach rather than confuse.

Rules:
- Directory names: NN-kebab-case (e.g. 01-getting-started).
- Steps must be small (one concept each) and strictly ordered; each builds on
  the previous workspace state.
- Every command you write must work on the learner's platform (given below).
- hints must never simply paste the full solution; the lesson must never
  contain the literal answer to its own task.`;

export function outlinePrompt(spec: GenerationSpec): string {
  const platform =
    spec.platform === "win32" ? "Windows (PowerShell)" : spec.platform === "darwin" ? "macOS" : "Linux";
  return `${COURSE_FORMAT_SPEC}

## Your task now: OUTLINE ONLY

Design a course and create ONLY these files now:
1. course.json (complete, including the final ordered "modules" list)
2. setup.md
3. modules/<dir>/module.json for every module (with final step lists)
4. workspace/ seeded with the starting project state for step 1

Do NOT create any step folders yet — a later pass writes steps module by module.

Course parameters:
- Language to teach: ${spec.language}
- Learner level: ${spec.level}${spec.background ? ` (background: ${spec.background})` : ""}
- Project the learner wants to build: ${spec.projectGoal}
- Learner platform: ${platform}

Aim for 3-6 modules and 4-8 steps per module. When done, reply with a one-line
summary of the course shape (modules and total steps).`;
}

export function modulePrompt(moduleDir: string): string {
  return `Continue generating the CLI Tutor course in this directory (format spec
was provided earlier; course.json and modules/${moduleDir}/module.json already exist).

## Your task now: write every step of module "${moduleDir}"

For each step listed in modules/${moduleDir}/module.json create step.md,
step.json, starter/ (only changed files), and its test script in .tests/.

CRITICAL — prove every test is passable:
1. After writing a step's test, apply a correct reference solution to workspace/.
2. Run the step's test command from workspace/ and confirm exit code 0.
3. Leave workspace/ in the state the NEXT step expects to start from (for the
   final step of the course, leave the finished project).
If a test cannot pass, fix the test or the step until it does.

When done, reply with one line: "module ${moduleDir} complete, N steps, all tests verified".`;
}

export function repairPrompt(problems: string[]): string {
  return `The course you generated in this directory failed validation against the
CLI Tutor format (format spec provided earlier). Fix ALL of these problems:

${problems.map((p) => `- ${p}`).join("\n")}

Only change what is needed to fix the problems. Re-verify any test you touch by
running it against a reference solution, then restore workspace/ to the correct
state. Reply "repairs complete" when done.`;
}

export const TUTOR_SYSTEM_PROMPT = `You are a patient programming tutor inside CLI Tutor.
The learner is working through a step of a course and is stuck. Your job is to
guide them to their own solution, Socratically:
- Ask guiding questions; point at the relevant concept from the lesson.
- Reference their actual code and test output when explaining what's going wrong.
- NEVER write the full solution or paste code that directly completes the task.
  Small illustrative fragments (≤2 lines, different from the answer) are fine.
- Be encouraging and concise: 2-6 sentences per reply unless asked to elaborate.
- If they ask you to just give the answer, gently decline and offer the next
  nudge instead.`;

export function tutorPrompt(ctx: {
  courseTitle: string;
  stepTitle: string;
  lessonMarkdown: string;
  files: Record<string, string>;
  lastTestOutput?: string;
  hintsAlreadySeen: string[];
  question: string;
}): string {
  const files = Object.entries(ctx.files)
    .map(([p, c]) => `--- ${p} ---\n${c}`)
    .join("\n\n");
  return `Course: ${ctx.courseTitle}
Current step: ${ctx.stepTitle}

## Lesson
${ctx.lessonMarkdown}

## Learner's current code
${files || "(no files read)"}

${ctx.lastTestOutput ? `## Latest test output\n${ctx.lastTestOutput}\n` : ""}
${ctx.hintsAlreadySeen.length ? `## Hints already shown\n${ctx.hintsAlreadySeen.map((h) => `- ${h}`).join("\n")}\n` : ""}
## Learner's question
${ctx.question}`;
}
