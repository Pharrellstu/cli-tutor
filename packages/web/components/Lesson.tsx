"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renders step.md with the app's quiet typographic voice. */
export function Lesson({ markdown }: { markdown: string }) {
  return (
    <div className="lesson space-y-3 text-sm leading-relaxed text-ink">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: (p) => <h1 className="text-lg font-semibold" {...p} />,
          h2: (p) => <h2 className="mt-4 text-base font-semibold" {...p} />,
          h3: (p) => <h3 className="mt-3 text-sm font-semibold" {...p} />,
          p: (p) => <p className="text-muted" {...p} />,
          li: (p) => <li className="ml-4 list-disc text-muted" {...p} />,
          strong: (p) => <strong className="font-semibold text-ink" {...p} />,
          a: (p) => <a className="text-accent underline" target="_blank" {...p} />,
          code: ({ className, children }) =>
            className ? (
              <code className={`${className} font-mono text-xs`}>{children}</code>
            ) : (
              <code className="rounded bg-raised px-1 py-0.5 font-mono text-xs text-accent">
                {children}
              </code>
            ),
          pre: (p) => (
            <pre
              className="overflow-x-auto rounded-md border border-edge bg-raised p-3 font-mono text-xs leading-relaxed text-ink"
              {...p}
            />
          ),
          blockquote: (p) => (
            <blockquote
              className="rounded-md border border-accent/40 bg-accent/5 px-4 py-3 [&_p]:text-ink"
              {...p}
            />
          ),
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
