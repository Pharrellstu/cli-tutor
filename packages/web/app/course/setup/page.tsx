"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, type CourseDetail } from "@/lib/api";
import { Button, Panel, Prompt, ErrorNote } from "@/components/ui";

type CheckState = { status: "idle" | "checking" | "passed" | "failed"; output?: string };

export default function SetupPage() {
  return (
    <Suspense>
      <Setup />
    </Suspense>
  );
}

function Setup() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [checks, setChecks] = useState<Record<number, CheckState>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    api<CourseDetail>(`/api/courses/${id}`)
      .then(setCourse)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  if (error) return <div className="mx-auto max-w-2xl p-8"><ErrorNote>{error}</ErrorNote></div>;
  if (!course || !id) return null;

  const tools = course.manifest.tools;
  const allPassed = tools.length > 0 && tools.every((_, i) => checks[i]?.status === "passed");
  const platform = navigator.platform.toLowerCase().includes("mac")
    ? "macos"
    : navigator.platform.toLowerCase().includes("win")
      ? "windows"
      : "linux";

  async function runCheck(i: number) {
    setChecks((c) => ({ ...c, [i]: { status: "checking" } }));
    try {
      const res = await api<{ passed: boolean; output: string }>(
        `/api/courses/${id}/setup/check`,
        { method: "POST", body: JSON.stringify({ toolIndex: i }) },
      );
      setChecks((c) => ({
        ...c,
        [i]: { status: res.passed ? "passed" : "failed", output: res.output.trim() },
      }));
    } catch (e) {
      setChecks((c) => ({ ...c, [i]: { status: "failed", output: (e as Error).message } }));
    }
  }

  async function start() {
    await api(`/api/courses/${id}/setup/complete`, { method: "POST" });
    router.push(`/course/?id=${id}`);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-xl font-semibold">Let&apos;s set up your machine</h1>
      <p className="mt-1 text-sm text-muted">
        This course needs {tools.length} tool{tools.length === 1 ? "" : "s"}. Run each check —
        install anything that&apos;s missing, then check again.
      </p>

      <div className="mt-8 space-y-4">
        {tools.map((tool, i) => {
          const state = checks[i] ?? { status: "idle" };
          return (
            <Panel key={tool.name} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium">{tool.name}</span>
                  {tool.minVersion && (
                    <span className="ml-2 font-mono text-xs text-muted">≥ {tool.minVersion}</span>
                  )}
                  <div className="mt-0.5 text-sm text-muted">{tool.why}</div>
                </div>
                <div className="flex items-center gap-3">
                  {state.status === "passed" && <span className="font-mono text-pass">✓</span>}
                  {state.status === "failed" && <span className="font-mono text-fail">✗</span>}
                  <Button kind="ghost" onClick={() => runCheck(i)} busy={state.status === "checking"}>
                    {state.status === "idle" ? "Check" : "Check again"}
                  </Button>
                </div>
              </div>

              {state.output && (
                <pre
                  className={`mt-3 overflow-x-auto rounded-md bg-raised p-2.5 font-mono text-xs ${
                    state.status === "failed" ? "text-fail" : "text-muted"
                  }`}
                >
                  {state.output}
                </pre>
              )}

              {state.status === "failed" && (
                <div className="mt-3 rounded-md border border-edge p-3 text-sm text-muted">
                  <div className="mb-1 font-mono text-xs uppercase tracking-wider">
                    install on {platform}
                  </div>
                  {tool.install[platform as keyof typeof tool.install]}
                </div>
              )}
            </Panel>
          );
        })}
      </div>

      <div className="mt-8 flex items-center gap-4">
        <Button onClick={start} disabled={!allPassed}>
          Start course →
        </Button>
        {!allPassed && (
          <button onClick={start} className="font-mono text-xs text-muted hover:text-ink">
            skip checks (not recommended)
          </button>
        )}
      </div>
    </div>
  );
}
