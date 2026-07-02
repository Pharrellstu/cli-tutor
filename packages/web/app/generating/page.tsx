"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, wsUrl, type JobSnapshot } from "@/lib/api";
import { Button, Panel, ErrorNote } from "@/components/ui";

const PHASES: Array<{ id: string; label: string }> = [
  { id: "outline", label: "Designing your curriculum" },
  { id: "steps", label: "Writing lessons, starter code & tests" },
  { id: "validate", label: "Verifying course structure" },
];

export default function GeneratingPage() {
  return (
    <Suspense>
      <Generating />
    </Suspense>
  );
}

function Generating() {
  const jobId = useSearchParams().get("job");
  const [snapshot, setSnapshot] = useState<JobSnapshot | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [showLog, setShowLog] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!jobId) return;
    let closed = false;
    const socket = new WebSocket(wsUrl(`/api/generate/${jobId}/stream`));
    socket.onmessage = (m) => {
      const msg = JSON.parse(m.data as string);
      if (msg.type === "event") {
        setSnapshot((s) => ({
          status: "running",
          events: [...(s?.events ?? []), msg],
          courseId: s?.courseId,
        }));
        if (msg.detail) setLog((l) => [...l.slice(-400), msg.detail]);
      } else if (msg.type === "end") {
        setSnapshot((s) => ({
          status: msg.status,
          events: s?.events ?? [],
          error: msg.error,
          courseId: msg.courseId,
        }));
      }
    };
    socket.onclose = () => {
      // If we never got the end frame (e.g. page opened late), poll once.
      if (!closed)
        api<JobSnapshot>(`/api/generate/${jobId}`).then(setSnapshot).catch(() => {});
    };
    return () => {
      closed = true;
      socket.close();
    };
  }, [jobId]);

  useEffect(() => {
    logRef.current?.scrollTo(0, logRef.current.scrollHeight);
  }, [log]);

  if (!jobId) return <ErrorNote>Missing job id.</ErrorNote>;

  const events = snapshot?.events ?? [];
  const currentPhase = events.length ? events[events.length - 1].phase : "outline";
  const lastStatus = events.length ? events[events.length - 1].status : "Starting the agent…";
  const phaseIndex = PHASES.findIndex((p) => p.id === currentPhase);

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      {snapshot?.status === "succeeded" ? (
        <div className="text-center">
          <div className="font-mono text-3xl text-pass">✓</div>
          <h1 className="mt-3 text-xl font-semibold">Your course is ready</h1>
          <div className="mt-8">
            <Button href={`/course/?id=${snapshot.courseId}`}>Start course</Button>
          </div>
        </div>
      ) : snapshot?.status === "failed" ? (
        <div>
          <h1 className="mb-4 text-xl font-semibold">Generation hit a snag</h1>
          <ErrorNote>{snapshot.error?.message}</ErrorNote>
          {snapshot.error?.problems?.length ? (
            <pre className="mt-3 max-h-60 overflow-auto rounded-md border border-edge bg-surface p-3 font-mono text-xs text-muted">
              {snapshot.error.problems.join("\n")}
            </pre>
          ) : null}
          <div className="mt-6 flex gap-3">
            <Button href="/new/">Start over</Button>
            <Button href="/" kind="quiet">
              Back to library
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <h1 className="text-xl font-semibold">Building your course…</h1>
          <p className="mt-1 text-sm text-muted">
            Good courses take a few minutes — every exercise is verified against a working
            solution.
          </p>

          <Panel className="mt-8 p-5">
            <div className="space-y-3 font-mono text-sm">
              {PHASES.map((p, i) => {
                const state =
                  i < phaseIndex || snapshot?.status === "succeeded"
                    ? "done"
                    : i === phaseIndex
                      ? "active"
                      : "pending";
                return (
                  <div key={p.id} className="flex items-center gap-3">
                    {state === "done" ? (
                      <span className="text-pass">✓</span>
                    ) : state === "active" ? (
                      <span className="animate-pulse text-accent">●</span>
                    ) : (
                      <span className="text-edge">·</span>
                    )}
                    <span className={state === "pending" ? "text-muted" : "text-ink"}>
                      {p.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 border-t border-edge pt-3 font-mono text-xs text-muted">
              {lastStatus}
            </div>
          </Panel>

          <button
            onClick={() => setShowLog(!showLog)}
            className="mt-4 font-mono text-xs text-muted hover:text-ink"
          >
            {showLog ? "▾ hide details" : "▸ show details"}
          </button>
          {showLog && (
            <pre
              ref={logRef}
              className="mt-2 max-h-64 overflow-auto rounded-md border border-edge bg-surface p-3 font-mono text-xs leading-relaxed text-muted"
            >
              {log.join("\n") || "waiting for agent output…"}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
