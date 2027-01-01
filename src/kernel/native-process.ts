import { spawn, type ChildProcess } from "node:child_process";

import type { NativeBinary } from "./native-binary.js";

export interface NativeProcessOptions {
  /** Resolves and verifies the executable before a spawn. */
  binary: NativeBinary;
  /** Explicit executable path; defaults to the platform binary from `binary`. */
  binaryPath?: string;
  configPath?: string;
  systemId?: string;
  env?: NodeJS.ProcessEnv;
  /** Receives each stdout chunk; the peer owns newline framing. */
  onStdout: (chunk: string) => void;
  /** Called when the running child fails, with the message before the stderr suffix. */
  onFailure: (message: string) => void;
}

function count(stream: unknown, referenced: boolean): void {
  const handle = stream as { ref?: () => void; unref?: () => void } | null | undefined;
  const method = referenced ? handle?.ref : handle?.unref;
  if (typeof method === "function") method.call(handle);
}

function hold(running: ChildProcess, referenced: boolean): void {
  count(running.stdin, referenced);
  count(running.stdout, referenced);
  count(running.stderr, referenced);
}

/**
 * One spawned native server process: spawn arguments and environment, stream references, the
 * process-exit cleanup hook, the stderr ring and the close/restart lifecycle.
 */
export class NativeProcess {
  /** Native processes currently running, killed once if the host process exits. */
  private static readonly liveChildren = new Set<ChildProcess>();
  private static exitHookInstalled = false;

  private readonly options: NativeProcessOptions;
  private child: ChildProcess | undefined;
  private readonly stderrLines: string[] = [];

  constructor(options: NativeProcessOptions) {
    this.options = options;
  }

  get isRunning(): boolean {
    return this.child !== undefined;
  }

  start(): ChildProcess {
    if (this.child) return this.child;
    const file = this.options.binary.resolve(this.options.binaryPath);

    const args = ["--host-bridge"];
    if (this.options.configPath) args.push("--config", this.options.configPath);
    if (this.options.systemId) args.push("--system", this.options.systemId);

    const started = spawn(file, args, {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
      ...(this.options.env ? { env: this.options.env } : {}),
    });
    this.child = started;
    started.stdout?.setEncoding("utf8");
    started.stdout?.on("data", (chunk: string) => {
      this.options.onStdout(chunk);
    });
    started.stderr?.setEncoding("utf8");
    started.stderr?.on("data", (chunk: string) => {
      for (const line of chunk.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed.length === 0) continue;
        this.stderrLines.push(trimmed);
        if (this.stderrLines.length > 10) this.stderrLines.shift();
      }
    });
    const fail = (message: string): void => {
      // A late exit or error from a child this server already let go must not clear the process it
      // started afterwards.
      if (this.child === started) this.options.onFailure(message);
    };
    started.stdin?.on("error", (problem) =>
      fail(`the Rust server stopped listening: ${problem.message}`),
    );
    started.on("error", (problem) =>
      fail(`the Rust server could not be started: ${problem.message}`),
    );
    started.on("exit", (code) => fail(`the Rust server stopped (exit ${code ?? "signal"})`));
    started.unref();
    hold(started, false);
    NativeProcess.trackChild(started);
    return started;
  }

  write(frame: Record<string, unknown>): void {
    const running = this.child;
    if (!running || !running.stdin || running.stdin.destroyed) return;
    running.stdin.write(`${JSON.stringify(frame)}\n`);
  }

  /** Keeps the child's streams referenced while a request or host callback is outstanding. */
  ref(): void {
    if (this.child) hold(this.child, true);
  }

  /** Releases the child's streams once no request or callback needs the process alive. */
  unref(): void {
    if (this.child) hold(this.child, false);
  }

  /** Drops a failed child without touching its stderr history. */
  detach(): void {
    this.child = undefined;
  }

  /** Appends the last ten stderr lines, when there are any, to a failure message. */
  failureMessage(message: string): string {
    return this.stderrLines.length > 0 ? `${message}: ${this.stderrLines.join(" | ")}` : message;
  }

  async close(): Promise<void> {
    const running = this.child;
    if (!running) return;
    this.child = undefined;
    try {
      running.stdin?.end();
    } catch {
      /* ignore */
    }
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = (): void => {
        if (settled) return;
        settled = true;
        resolve();
      };
      running.once("exit", done);
      setTimeout(() => {
        try {
          running.kill();
        } catch {
          /* ignore */
        }
        done();
      }, 300);
    });
  }

  private static trackChild(child: ChildProcess): void {
    NativeProcess.liveChildren.add(child);
    child.once("exit", () => NativeProcess.liveChildren.delete(child));
    if (NativeProcess.exitHookInstalled) return;
    NativeProcess.exitHookInstalled = true;
    process.once("exit", () => {
      for (const running of NativeProcess.liveChildren) {
        try {
          running.kill();
        } catch {
          /* already exited */
        }
      }
    });
  }
}
