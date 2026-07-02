"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { wsUrl } from "@/lib/api";

interface ChatMessage {
  role: "learner" | "tutor";
  text: string;
  streaming?: boolean;
}

export function TutorPanel({
  courseId,
  stepKey,
  lastTestOutput,
  onClose,
}: {
  courseId: string;
  stepKey: string;
  lastTestOutput?: string;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const sentTestOutput = useRef(false);

  useEffect(() => {
    const [moduleDir, stepDir] = stepKey.split("/");
    const socket = new WebSocket(
      wsUrl(`/api/courses/${courseId}/steps/${moduleDir}/${stepDir}/tutor`),
    );
    socketRef.current = socket;
    socket.onmessage = (m) => {
      const msg = JSON.parse(m.data as string);
      if (msg.type === "delta") {
        setMessages((ms) => {
          const last = ms[ms.length - 1];
          if (last?.role === "tutor" && last.streaming) {
            return [...ms.slice(0, -1), { ...last, text: last.text + msg.text }];
          }
          return [...ms, { role: "tutor", text: msg.text, streaming: true }];
        });
      } else if (msg.type === "done") {
        setBusy(false);
        setMessages((ms) => {
          const last = ms[ms.length - 1];
          if (last?.role === "tutor" && last.streaming)
            return [...ms.slice(0, -1), { role: "tutor", text: msg.reply || last.text }];
          return [...ms, { role: "tutor", text: msg.reply }];
        });
      } else if (msg.type === "error") {
        setBusy(false);
        setMessages((ms) => [
          ...ms,
          { role: "tutor", text: `Something went wrong: ${msg.error}` },
        ]);
      }
    };
    return () => socket.close();
  }, [courseId, stepKey]);

  useEffect(() => {
    threadRef.current?.scrollTo(0, threadRef.current.scrollHeight);
  }, [messages]);

  function send() {
    const question = input.trim();
    if (!question || busy || socketRef.current?.readyState !== WebSocket.OPEN) return;
    setMessages((ms) => [...ms, { role: "learner", text: question }]);
    setInput("");
    setBusy(true);
    socketRef.current.send(
      JSON.stringify({
        question,
        // Attach the failing output once so the tutor sees what you see.
        lastTestOutput: sentTestOutput.current ? undefined : lastTestOutput,
      }),
    );
    sentTestOutput.current = true;
  }

  return (
    <aside className="flex w-96 shrink-0 flex-col border-l border-edge bg-surface">
      <div className="flex items-center justify-between border-b border-edge px-4 py-2.5">
        <div className="font-mono text-sm">
          <span className="text-accent">❯</span> tutor
        </div>
        <button onClick={onClose} className="text-muted hover:text-ink" aria-label="Close tutor">
          ✕
        </button>
      </div>

      <div ref={threadRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-sm text-muted">
            I can see this step, your code, and your latest test run. What&apos;s confusing?
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-[90%] rounded-md px-3 py-2 text-sm ${
              m.role === "learner"
                ? "ml-auto bg-raised text-ink"
                : "border border-edge text-muted [&_code]:font-mono [&_code]:text-xs [&_code]:text-accent"
            }`}
          >
            {m.role === "tutor" ? <ReactMarkdown>{m.text}</ReactMarkdown> : m.text}
            {m.streaming && <span className="animate-pulse text-accent"> ▍</span>}
          </div>
        ))}
      </div>

      <div className="border-t border-edge p-3">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder={busy ? "tutor is thinking…" : "ask a question"}
            disabled={busy}
            className="flex-1 rounded-md border border-edge bg-raised px-3 py-2 text-sm outline-none focus:border-accent disabled:opacity-50"
          />
          <button
            onClick={send}
            disabled={busy || !input.trim()}
            className="rounded-md bg-accent px-3 font-mono text-sm text-bg disabled:opacity-40"
          >
            ↵
          </button>
        </div>
        <p className="mt-2 text-[11px] text-muted">
          Your tutor guides — it won&apos;t write the answer for you.
        </p>
      </div>
    </aside>
  );
}
