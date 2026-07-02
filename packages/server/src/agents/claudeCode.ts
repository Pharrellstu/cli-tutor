import { execa } from "execa";
import readline from "node:readline";
import type { AgentDetection, AgentRunner, RunOptions, RunResult } from "./types.js";

const DEFAULT_TIMEOUT_MS = 15 * 60_000;

export async function detectClaudeCode(): Promise<AgentDetection> {
  try {
    const res = await execa("claude --version", { shell: true, reject: false, timeout: 15_000 });
    if (res.exitCode === 0) {
      return {
        id: "claude-code",
        name: "Claude Code",
        installed: true,
        version: res.stdout.trim(),
      };
    }
  } catch {
    /* fall through */
  }
  return { id: "claude-code", name: "Claude Code", installed: false };
}

/**
 * Runs one headless `claude -p` invocation, parsing stream-json events.
 * Assistant text chunks are forwarded to onActivity for live logs; the
 * final "result" event supplies the return value and session id.
 */
export class ClaudeCodeRunner implements AgentRunner {
  async run(
    prompt: string,
    opts: RunOptions,
    onActivity?: (line: string) => void,
  ): Promise<RunResult> {
    const args = ["-p", "--output-format", "stream-json", "--verbose"];
    if (opts.systemPrompt) args.push("--append-system-prompt", opts.systemPrompt);
    if (opts.allowedTools?.length) args.push("--allowedTools", opts.allowedTools.join(","));
    args.push("--permission-mode", "acceptEdits");
    if (opts.resumeSessionId) args.push("--resume", opts.resumeSessionId);

    const child = execa("claude", args, {
      cwd: opts.cwd,
      shell: process.platform === "win32", // claude is a .cmd shim on Windows
      input: prompt,
      reject: false,
      timeout: opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      buffer: { stdout: false, stderr: true },
    });

    let text = "";
    let sessionId: string | undefined;
    let isError = false;

    if (child.stdout) {
      const rl = readline.createInterface({ input: child.stdout });
      for await (const line of rl) {
        if (!line.trim()) continue;
        let event: {
          type?: string;
          subtype?: string;
          session_id?: string;
          result?: string;
          is_error?: boolean;
          message?: { content?: Array<{ type: string; text?: string; name?: string }> };
        };
        try {
          event = JSON.parse(line);
        } catch {
          continue;
        }
        if (event.session_id) sessionId = event.session_id;
        if (event.type === "assistant") {
          for (const block of event.message?.content ?? []) {
            if (block.type === "text" && block.text) onActivity?.(block.text);
            if (block.type === "tool_use" && block.name) onActivity?.(`[${block.name}]`);
          }
        } else if (event.type === "result") {
          text = event.result ?? "";
          isError = Boolean(event.is_error);
        }
      }
    }

    const finished = await child;
    return {
      text,
      sessionId,
      isError: isError || finished.exitCode !== 0,
      exitCode: finished.exitCode ?? null,
    };
  }
}
