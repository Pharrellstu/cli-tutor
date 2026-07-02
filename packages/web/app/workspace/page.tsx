"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  api,
  type CourseDetail,
  type StepDetail,
  type TestRunResponse,
} from "@/lib/api";
import { Lesson } from "@/components/Lesson";
import { TutorPanel } from "@/components/TutorPanel";
import { ErrorNote } from "@/components/ui";

const Terminal = dynamic(() => import("@/components/Terminal").then((m) => m.Terminal), {
  ssr: false,
});
const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

const LANG_BY_EXT: Record<string, string> = {
  js: "javascript", ts: "typescript", py: "python", rs: "rust", go: "go",
  java: "java", cs: "csharp", sql: "sql", md: "markdown", json: "json",
  html: "html", css: "css", sh: "shell", toml: "toml", yml: "yaml", yaml: "yaml",
};

export default function WorkspacePage() {
  return (
    <Suspense>
      <Workspace />
    </Suspense>
  );
}

function Workspace() {
  const params = useSearchParams();
  const courseId = params.get("id");
  const stepKeyParam = params.get("step");

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [step, setStep] = useState<StepDetail | null>(null);
  const [error, setError] = useState("");

  // Editor state
  const [openFile, setOpenFile] = useState<string | null>(null);
  const [contents, setContents] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});

  // Bottom panel
  const [tab, setTab] = useState<"terminal" | "tests">("terminal");
  const [running, setRunning] = useState(false);
  const [testResult, setTestResult] = useState<TestRunResponse | null>(null);

  // Help
  const [tutorOpen, setTutorOpen] = useState(false);

  const loadStep = useCallback(
    async (key: string) => {
      if (!courseId) return;
      const [moduleDir, stepDir] = key.split("/");
      const s = await api<StepDetail>(`/api/courses/${courseId}/steps/${moduleDir}/${stepDir}`);
      setStep(s);
      setTestResult(null);
      setTutorOpen(false);
      const files: Record<string, string> = {};
      for (const rel of s.filesToOpen) {
        try {
          const f = await api<{ content: string }>(
            `/api/courses/${courseId}/files/content?path=workspace/${encodeURIComponent(rel)}`,
          );
          files[rel] = f.content;
        } catch {
          files[rel] = "";
        }
      }
      setContents(files);
      setDirty({});
      setOpenFile(s.filesToOpen[0] ?? null);
    },
    [courseId],
  );

  useEffect(() => {
    if (!courseId || !stepKeyParam) return;
    api<CourseDetail>(`/api/courses/${courseId}`)
      .then(setCourse)
      .catch((e: Error) => setError(e.message));
    loadStep(stepKeyParam).catch((e: Error) => setError(e.message));
  }, [courseId, stepKeyParam, loadStep]);

  const saveAll = useCallback(async () => {
    if (!courseId) return;
    for (const [rel, isDirty] of Object.entries(dirty)) {
      if (!isDirty) continue;
      await api(`/api/courses/${courseId}/files/content?path=workspace/${encodeURIComponent(rel)}`, {
        method: "PUT",
        body: JSON.stringify({ content: contents[rel] }),
      });
    }
    setDirty({});
  }, [courseId, dirty, contents]);

  const runTests = useCallback(async () => {
    if (!courseId || !step || running) return;
    setRunning(true);
    setTab("tests");
    try {
      await saveAll();
      const [moduleDir, stepDir] = step.key.split("/");
      const res = await api<TestRunResponse>(
        `/api/courses/${courseId}/steps/${moduleDir}/${stepDir}/run-tests`,
        { method: "POST" },
      );
      setTestResult(res);
      if (res.passed) {
        // Refresh lock states so the syllabus/nav reflect the pass.
        api<CourseDetail>(`/api/courses/${courseId}`).then(setCourse).catch(() => {});
      }
    } catch (e) {
      // Surface run failures inside the tests panel instead of nuking the screen.
      setTestResult({
        passed: false,
        output: `Could not run tests: ${(e as Error).message}`,
        durationMs: 0,
        stepCompleted: false,
        nextStep: null,
        courseCompleted: false,
      });
    } finally {
      setRunning(false);
    }
  }, [courseId, step, running, saveAll]);

  // Ctrl+Enter runs tests; Ctrl+S saves.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void runTests();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        void saveAll();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [runTests, saveAll]);

  if (error)
    return (
      <div className="mx-auto max-w-3xl p-8">
        <ErrorNote>{error}</ErrorNote>
      </div>
    );
  if (!courseId || !step || !course) return null;

  const allSteps = course.modules.flatMap((m) => m.steps);
  const idx = allSteps.findIndex((s) => s.key === step.key);
  const stepNumber = idx + 1;
  const next = allSteps[idx + 1];
  const prev = allSteps[idx - 1];
  const hasDirty = Object.values(dirty).some(Boolean);

  return (
    <div className="flex h-[calc(100vh-3rem)]">
      {/* Lesson panel */}
      <aside className="flex w-[360px] shrink-0 flex-col border-r border-edge bg-surface">
        <div className="border-b border-edge px-4 py-2.5">
          <div className="flex items-center justify-between font-mono text-xs text-muted">
            <Link href={`/course/?id=${courseId}`} className="hover:text-accent">
              ← syllabus
            </Link>
            <span>
              step {stepNumber}/{allSteps.length}
            </span>
            <span className="flex gap-2">
              {prev?.unlocked ? (
                <Link href={`/workspace/?id=${courseId}&step=${prev.key}`} className="hover:text-accent">
                  ‹
                </Link>
              ) : (
                <span className="opacity-30">‹</span>
              )}
              {next?.unlocked ? (
                <Link href={`/workspace/?id=${courseId}&step=${next.key}`} className="hover:text-accent">
                  ›
                </Link>
              ) : (
                <span className="opacity-30">›</span>
              )}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <Lesson markdown={step.lesson} />
        </div>

        <HintsBlock
          courseId={courseId}
          step={step}
          onStepUpdate={setStep}
          onAskTutor={() => setTutorOpen(true)}
        />
      </aside>

      {/* Editor + bottom panel */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-edge bg-surface pr-3">
          <div className="flex">
            {step.filesToOpen.map((rel) => (
              <button
                key={rel}
                onClick={() => setOpenFile(rel)}
                className={`border-r border-edge px-4 py-2 font-mono text-xs ${
                  openFile === rel ? "bg-bg text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {rel}
                {dirty[rel] ? <span className="ml-1 text-accent">●</span> : null}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            {hasDirty && (
              <button onClick={saveAll} className="font-mono text-xs text-muted hover:text-ink">
                save (ctrl+s)
              </button>
            )}
            <button
              onClick={runTests}
              disabled={running}
              className="my-1.5 rounded-md bg-accent px-3.5 py-1 font-mono text-sm font-medium text-bg hover:bg-accent/90 disabled:opacity-50"
            >
              {running ? "running…" : "▶ run tests"}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1">
          {openFile !== null && (
            <Editor
              path={openFile}
              language={LANG_BY_EXT[openFile.split(".").pop() ?? ""] ?? "plaintext"}
              value={contents[openFile] ?? ""}
              onChange={(v) => {
                setContents((c) => ({ ...c, [openFile]: v ?? "" }));
                setDirty((d) => ({ ...d, [openFile]: true }));
              }}
              theme="vs-dark"
              options={{
                fontSize: 13,
                minimap: { enabled: false },
                fontFamily: "ui-monospace, Cascadia Code, Menlo, Consolas, monospace",
                scrollBeyondLastLine: false,
                padding: { top: 12 },
              }}
            />
          )}
        </div>

        {/* Bottom: terminal / tests */}
        <div className="flex h-64 shrink-0 flex-col border-t border-edge bg-surface">
          <div className="flex border-b border-edge font-mono text-xs">
            {(["terminal", "tests"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 ${tab === t ? "bg-bg text-ink" : "text-muted hover:text-ink"}`}
              >
                {t}
                {t === "tests" && testResult && (
                  <span className={testResult.passed ? "ml-1.5 text-pass" : "ml-1.5 text-fail"}>
                    {testResult.passed ? "✓" : "✗"}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1">
            <div className={tab === "terminal" ? "h-full p-2" : "hidden"}>
              <Terminal courseId={courseId} />
            </div>
            {tab === "tests" && (
              <TestsPanel result={testResult} running={running} courseId={courseId} next={next} />
            )}
          </div>
        </div>
      </div>

      {tutorOpen && (
        <TutorPanel
          courseId={courseId}
          stepKey={step.key}
          lastTestOutput={testResult?.output}
          onClose={() => setTutorOpen(false)}
        />
      )}
    </div>
  );
}

function TestsPanel({
  result,
  running,
  courseId,
  next,
}: {
  result: TestRunResponse | null;
  running: boolean;
  courseId: string;
  next?: { key: string; unlocked: boolean };
}) {
  if (running)
    return <div className="p-4 font-mono text-sm text-muted">running tests…</div>;
  if (!result)
    return (
      <div className="p-4 font-mono text-sm text-muted">
        run tests to check your work — <span className="text-ink">ctrl+enter</span>
      </div>
    );
  return (
    <div className="flex h-full flex-col">
      <div
        className={`flex items-center justify-between px-4 py-2 font-mono text-sm ${
          result.passed ? "text-pass" : "text-fail"
        }`}
      >
        <span>{result.passed ? "✓ all checks passed" : "✗ checks failed"}</span>
        <span className="flex items-center gap-3">
          <span className="text-xs text-muted">{result.durationMs}ms</span>
          {result.passed &&
            (result.courseCompleted ? (
              <Link
                href={`/course/?id=${courseId}`}
                className="rounded-md bg-pass px-3 py-1 text-xs font-medium text-bg"
              >
                course complete →
              </Link>
            ) : result.nextStep ? (
              <Link
                href={`/workspace/?id=${courseId}&step=${result.nextStep}`}
                className="rounded-md bg-pass px-3 py-1 text-xs font-medium text-bg"
              >
                next step →
              </Link>
            ) : null)}
        </span>
      </div>
      <pre className="min-h-0 flex-1 overflow-auto px-4 pb-3 font-mono text-xs leading-relaxed text-muted">
        {result.output || "(no output)"}
      </pre>
    </div>
  );
}

function HintsBlock({
  courseId,
  step,
  onStepUpdate,
  onAskTutor,
}: {
  courseId: string;
  step: StepDetail;
  onStepUpdate: (s: StepDetail) => void;
  onAskTutor: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const remaining = step.hintsTotal - step.hintsRevealed.length;

  async function reveal() {
    setBusy(true);
    try {
      const [moduleDir, stepDir] = step.key.split("/");
      const res = await api<{ hint: string }>(
        `/api/courses/${courseId}/steps/${moduleDir}/${stepDir}/hints/reveal`,
        { method: "POST" },
      );
      onStepUpdate({ ...step, hintsRevealed: [...step.hintsRevealed, res.hint] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-edge p-4">
      {step.hintsRevealed.length > 0 && (
        <div className="mb-3 space-y-2">
          {step.hintsRevealed.map((h, i) => (
            <div key={i} className="rounded-md border border-edge bg-raised px-3 py-2 text-sm text-muted">
              <span className="mr-2 font-mono text-xs text-accent">hint {i + 1}</span>
              {h}
            </div>
          ))}
        </div>
      )}
      {remaining > 0 ? (
        <button
          onClick={reveal}
          disabled={busy}
          className="w-full rounded-md border border-edge py-2 font-mono text-xs text-muted hover:border-accent/60 hover:text-accent disabled:opacity-50"
        >
          {step.hintsRevealed.length === 0
            ? `stuck? get a hint (${remaining} available)`
            : `another hint (${remaining} left)`}
        </button>
      ) : (
        <button
          onClick={onAskTutor}
          className="w-full rounded-md border border-accent/50 bg-accent/10 py-2 font-mono text-xs text-accent hover:bg-accent/20"
        >
          still stuck? ask your tutor
        </button>
      )}
    </div>
  );
}
