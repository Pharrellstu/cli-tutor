"use client";

import Link from "next/link";

export function Button({
  children,
  onClick,
  href,
  kind = "primary",
  disabled,
  busy,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  kind?: "primary" | "ghost" | "quiet";
  disabled?: boolean;
  busy?: boolean;
}) {
  const base =
    "inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 font-mono text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";
  const kinds = {
    primary: "bg-accent text-bg hover:bg-accent/90 font-medium",
    ghost: "border border-edge text-ink hover:border-accent/60 hover:text-accent",
    quiet: "text-muted hover:text-ink",
  } as const;
  const cls = `${base} ${kinds[kind]}`;
  if (href && !disabled) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} onClick={onClick} disabled={disabled || busy}>
      {busy ? <span className="animate-pulse">…</span> : null}
      {children}
    </button>
  );
}

/** Section label in the product's terminal voice: "❯ label" */
export function Prompt({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-3 font-mono text-xs uppercase tracking-wider text-muted">
      <span className="text-accent">❯</span> {children}
    </div>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-lg border border-edge bg-surface ${className}`}>{children}</div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <div className="rounded-md border border-fail/40 bg-fail/10 px-3 py-2 font-mono text-sm text-fail">
      {children}
    </div>
  );
}

/** Progress in the language of test output: "✓✓✓●····" line + count. */
export function StepProgress({ done, total }: { done: number; total: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-raised">
        <div
          className="h-full bg-accent transition-all"
          style={{ width: total ? `${(done / total) * 100}%` : "0%" }}
        />
      </div>
      <span className="font-mono text-xs text-muted">
        {done}/{total}
      </span>
    </div>
  );
}
