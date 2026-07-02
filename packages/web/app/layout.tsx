import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "CLI Tutor",
  description: "Learn any language by building something real — on your own machine.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased min-h-screen flex flex-col">
        <header className="border-b border-edge bg-surface">
          <div className="mx-auto flex h-12 max-w-6xl items-center justify-between px-4">
            <Link href="/" className="font-mono text-sm text-ink hover:text-accent">
              <span className="text-accent">❯</span> cli-tutor
            </Link>
            <span className="flex items-center gap-2 font-mono text-xs text-muted">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-pass" />
              local
            </span>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
