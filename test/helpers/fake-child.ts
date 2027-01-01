import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";

export interface JsonFrame {
  jsonrpc?: unknown;
  id?: unknown;
  method?: unknown;
  params?: unknown;
  result?: unknown;
  error?: unknown;
  [key: string]: unknown;
}

export interface SpawnRecord {
  file: string;
  args: string[];
  options: Record<string, unknown>;
  child: FakeChild;
}

export type FrameHandler = (frame: JsonFrame, child: FakeChild, record: SpawnRecord) => void;

class FakeStdin extends Writable {
  private buffer = "";
  constructor(
    private readonly onFrame: (frame: JsonFrame) => void,
    private readonly onEnd: () => void,
  ) {
    super();
  }
  override _write(
    chunk: Buffer | string,
    _encoding: BufferEncoding,
    callback: (error?: Error | null) => void,
  ): void {
    this.buffer += typeof chunk === "string" ? chunk : chunk.toString("utf8");
    let boundary = this.buffer.indexOf("\n");
    while (boundary >= 0) {
      const line = this.buffer.slice(0, boundary).replace(/\r$/, "").trim();
      this.buffer = this.buffer.slice(boundary + 1);
      if (line.length > 0) this.onFrame(JSON.parse(line) as JsonFrame);
      boundary = this.buffer.indexOf("\n");
    }
    callback();
  }
  override _final(callback: (error?: Error | null) => void): void {
    this.onEnd();
    callback();
  }
}

/** In-process stand-in for the native child process. */
export class FakeChild extends EventEmitter {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  readonly stdin: Writable;
  readonly frames: JsonFrame[] = [];
  killCalls = 0;
  exitOnEof = true;
  private record: SpawnRecord | undefined;
  private onFrame: FrameHandler | undefined;
  private exited = false;

  constructor() {
    super();
    this.stdin = new FakeStdin(
      (frame) => {
        this.frames.push(frame);
        if (this.record) this.onFrame?.(frame, this, this.record);
      },
      () => {
        if (this.exitOnEof) setImmediate(() => this.exit(0));
      },
    );
  }

  attach(record: SpawnRecord, onFrame: FrameHandler | undefined): void {
    this.record = record;
    this.onFrame = onFrame;
  }
  sendFrame(frame: JsonFrame): void {
    this.stdout.emit("data", `${JSON.stringify(frame)}\n`);
  }
  sendResult(id: unknown, result: unknown): void {
    this.sendFrame({ jsonrpc: "2.0", id, result });
  }
  sendError(id: unknown, error: { code?: unknown; message?: unknown; data?: unknown }): void {
    this.sendFrame({ jsonrpc: "2.0", id, error });
  }
  sendRawStdout(text: string): void {
    this.stdout.emit("data", text);
  }
  exit(code: number | null = 0, signal: NodeJS.Signals | null = null): void {
    if (this.exited) return;
    this.exited = true;
    setImmediate(() => this.emit("exit", code, signal));
  }
  unref(): void {}
  ref(): void {}
  kill(signal?: NodeJS.Signals | number): boolean {
    this.killCalls += 1;
    this.exit(null, typeof signal === "string" ? signal : "SIGTERM");
    return true;
  }
}

export class FakeSpawner {
  spawns: SpawnRecord[] = [];
  behavior: FrameHandler | undefined;
  handle(file: string, args: string[], options: Record<string, unknown>): FakeChild {
    const child = new FakeChild();
    const record: SpawnRecord = { file, args, options, child };
    this.spawns.push(record);
    child.attach(record, this.behavior);
    return child;
  }
}
