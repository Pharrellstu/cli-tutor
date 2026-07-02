"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type AgentInfo } from "@/lib/api";
import { Button, Panel, Prompt, ErrorNote } from "@/components/ui";

const LANGUAGES = ["Python", "JavaScript", "TypeScript", "Rust", "Go", "Java", "C#", "SQL"];

const LEVELS = [
  { value: "new-to-programming", label: "Brand new to programming" },
  { value: "knows-another-language", label: "I know another language" },
  { value: "dabbled", label: "I've dabbled in it" },
] as const;

export default function NewCoursePage() {
  const router = useRouter();
  const [language, setLanguage] = useState("");
  const [customLanguage, setCustomLanguage] = useState("");
  const [level, setLevel] = useState<string>("knows-another-language");
  const [background, setBackground] = useState("");
  const [projectGoal, setProjectGoal] = useState("");
  const [folder, setFolder] = useState("");
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ agents: AgentInfo[] }>("/api/agents")
      .then((r) => setAgent(r.agents[0]))
      .catch(() => setAgent(null));
  }, []);

  const chosenLanguage = language === "custom" ? customLanguage : language;
  const ready = chosenLanguage && projectGoal && folder && agent?.installed;

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const { jobId } = await api<{ jobId: string }>("/api/generate", {
        method: "POST",
        body: JSON.stringify({
          language: chosenLanguage,
          level,
          background: background || undefined,
          projectGoal,
          folder,
        }),
      });
      router.push(`/generating/?job=${jobId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-8 text-xl font-semibold">New course</h1>
      <div className="space-y-8">
        <section>
          <Prompt>what do you want to learn?</Prompt>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((l) => (
              <button
                key={l}
                onClick={() => setLanguage(l)}
                className={`rounded-md border px-3 py-1.5 font-mono text-sm transition-colors ${
                  language === l
                    ? "border-accent text-accent"
                    : "border-edge text-muted hover:text-ink"
                }`}
              >
                {l}
              </button>
            ))}
            <button
              onClick={() => setLanguage("custom")}
              className={`rounded-md border px-3 py-1.5 font-mono text-sm ${
                language === "custom"
                  ? "border-accent text-accent"
                  : "border-edge text-muted hover:text-ink"
              }`}
            >
              something else…
            </button>
          </div>
          {language === "custom" && (
            <input
              autoFocus
              value={customLanguage}
              onChange={(e) => setCustomLanguage(e.target.value)}
              placeholder="e.g. Elixir"
              className="mt-3 w-full rounded-md border border-edge bg-raised px-3 py-2 font-mono text-sm outline-none focus:border-accent"
            />
          )}
        </section>

        <section>
          <Prompt>how much do you know?</Prompt>
          <div className="space-y-2">
            {LEVELS.map((l) => (
              <label
                key={l.value}
                className={`flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm ${
                  level === l.value ? "border-accent" : "border-edge hover:border-muted"
                }`}
              >
                <input
                  type="radio"
                  name="level"
                  checked={level === l.value}
                  onChange={() => setLevel(l.value)}
                  className="accent-[#e2a94e]"
                />
                {l.label}
              </label>
            ))}
          </div>
          {level === "knows-another-language" && (
            <input
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              placeholder="which one? e.g. Python"
              className="mt-3 w-full rounded-md border border-edge bg-raised px-3 py-2 font-mono text-sm outline-none focus:border-accent"
            />
          )}
        </section>

        <section>
          <Prompt>what should we build?</Prompt>
          <textarea
            value={projectGoal}
            onChange={(e) => setProjectGoal(e.target.value)}
            placeholder="e.g. a CLI budget tracker that stores expenses in a file and prints monthly reports"
            rows={3}
            className="w-full rounded-md border border-edge bg-raised px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </section>

        <section>
          <Prompt>where should the course live?</Prompt>
          <input
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="C:\Users\you\courses\my-rust-course  (an empty or new folder)"
            className="w-full rounded-md border border-edge bg-raised px-3 py-2 font-mono text-sm outline-none focus:border-accent"
          />
        </section>

        <section>
          <Prompt>coding agent</Prompt>
          <Panel className="flex items-center justify-between px-4 py-3">
            {agent === null ? (
              <span className="text-sm text-muted">Checking for agents…</span>
            ) : agent.installed ? (
              <>
                <span className="font-mono text-sm">
                  <span className="text-pass">✓</span> {agent.name}{" "}
                  <span className="text-muted">{agent.version}</span>
                </span>
                <span className="text-xs text-muted">will generate your course</span>
              </>
            ) : (
              <div className="text-sm">
                <div className="font-mono text-fail">✗ No coding agent found</div>
                <div className="mt-1 text-muted">
                  Install Claude Code:{" "}
                  <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs">
                    npm install -g @anthropic-ai/claude-code
                  </code>
                </div>
              </div>
            )}
          </Panel>
        </section>

        <ErrorNote>{error || null}</ErrorNote>

        <div className="flex items-center gap-3">
          <Button onClick={submit} disabled={!ready} busy={busy}>
            Generate my course
          </Button>
          <Button href="/" kind="quiet">
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
