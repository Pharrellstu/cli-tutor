"use client";

import { useEffect, useRef } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { wsUrl } from "@/lib/api";

export function Terminal({ courseId }: { courseId: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new XTerm({
      fontFamily: "ui-monospace, Cascadia Code, Menlo, Consolas, monospace",
      fontSize: 13,
      theme: {
        background: "#151a21",
        foreground: "#e6edf3",
        cursor: "#e2a94e",
        selectionBackground: "#2a3341",
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    fit.fit();

    const socket = new WebSocket(wsUrl(`/api/courses/${courseId}/terminal`));
    socket.onmessage = (m) => term.write(m.data as string);
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
    };
    term.onData((data) => {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ type: "input", data }));
    });

    const onResize = () => {
      fit.fit();
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(el);

    return () => {
      observer.disconnect();
      socket.close();
      term.dispose();
    };
  }, [courseId]);

  return <div ref={containerRef} className="h-full w-full" />;
}
