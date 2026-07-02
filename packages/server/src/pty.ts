import os from "node:os";
import * as pty from "@lydell/node-pty";
import type { WebSocket } from "ws";

/**
 * Bridges one WebSocket to one shell PTY.
 * Client -> server messages are JSON: {type:"input",data} | {type:"resize",cols,rows}.
 * Server -> client messages are raw terminal output strings.
 */
export function attachPtySession(socket: WebSocket, cwd: string): void {
  const shell =
    os.platform() === "win32" ? "powershell.exe" : process.env.SHELL || "/bin/bash";

  const term = pty.spawn(shell, [], {
    name: "xterm-256color",
    cols: 80,
    rows: 24,
    cwd,
    env: process.env as Record<string, string>,
  });

  term.onData((data) => {
    if (socket.readyState === socket.OPEN) socket.send(data);
  });
  term.onExit(() => {
    if (socket.readyState === socket.OPEN) socket.close();
  });

  socket.on("message", (raw) => {
    let msg: { type: string; data?: string; cols?: number; rows?: number };
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (msg.type === "input" && typeof msg.data === "string") {
      term.write(msg.data);
    } else if (msg.type === "resize" && msg.cols && msg.rows) {
      term.resize(msg.cols, msg.rows);
    }
  });

  socket.on("close", () => term.kill());
}
