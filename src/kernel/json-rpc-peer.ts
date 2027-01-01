import { HostHttpError } from "./host-http.js";

export interface JsonRpcPeerOptions {
  /** Ensures the child process exists before a request id is allocated. */
  start: () => unknown;
  /** Keeps the process referenced while a request is outstanding. */
  ref: () => void;
  /** Writes one JSON-RPC frame to the child's stdin. */
  write: (frame: Record<string, unknown>) => void;
  /** Serves a callback the native process sent to this host. */
  handleHostCallback: (method: string, params: unknown) => Promise<unknown>;
  /** Called after a host callback settles so the host can release the process. */
  onSettled: () => void;
}

interface Waiter {
  resolve(value: unknown): void;
  reject(error: Error): void;
}

interface JsonRpcFrame {
  id?: unknown;
  method?: unknown;
  params?: unknown;
  result?: unknown;
  error?: { code?: unknown; message?: unknown; data?: unknown };
}

/**
 * Bidirectional JSON-RPC over newline-delimited frames.
 *
 * Owns the stdout line buffer, the numeric-id waiters, host callback dispatch and the JSON-RPC
 * error frame shape. Malformed lines and answers for unknown ids are ignored, as the native process
 * may log and answer out of order.
 */
export class JsonRpcPeer {
  private readonly options: JsonRpcPeerOptions;
  private readonly waiters = new Map<number, Waiter>();
  private buffer = "";
  private nextId = 1;
  private activeCallbacks = 0;

  constructor(options: JsonRpcPeerOptions) {
    this.options = options;
  }

  request(method: string, params?: unknown): Promise<unknown> {
    this.options.start();
    const id = this.nextId;
    this.nextId += 1;
    const answer = new Promise<unknown>((resolve, reject) => {
      this.waiters.set(id, { resolve, reject });
    });
    this.options.ref();
    this.options.write({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });
    return answer;
  }

  notify(method: string, params?: unknown): void {
    this.options.write({
      jsonrpc: "2.0",
      method,
      ...(params === undefined ? {} : { params }),
    });
  }

  /** Appends one stdout chunk and dispatches every complete trimmed non-empty line. */
  receive(chunk: string): void {
    this.buffer += chunk;
    let boundary = this.buffer.indexOf("\n");
    while (boundary >= 0) {
      const line = this.buffer.slice(0, boundary).trim();
      this.buffer = this.buffer.slice(boundary + 1);
      if (line !== "") this.onLine(line);
      boundary = this.buffer.indexOf("\n");
    }
  }

  /** Whether a request or host callback is still in flight. */
  busy(): boolean {
    return this.waiters.size > 0 || this.activeCallbacks > 0;
  }

  /** Rejects pending waiters and drops any partial inbound frame after a process failure. */
  failAll(message: string): void {
    const pending = [...this.waiters.values()];
    this.waiters.clear();
    this.buffer = "";
    for (const waiter of pending) waiter.reject(new Error(message));
  }

  /** Rejects pending waiters without touching the inbound frame buffer. */
  rejectAll(message: string): void {
    const pending = [...this.waiters.values()];
    this.waiters.clear();
    for (const waiter of pending) waiter.reject(new Error(message));
  }

  private onLine(line: string): void {
    let frame: JsonRpcFrame;
    try {
      frame = JSON.parse(line) as JsonRpcFrame;
    } catch {
      return;
    }
    if (typeof frame.method === "string" && frame.id !== undefined) {
      this.dispatchHostCallback(frame.id, frame.method, frame.params);
      return;
    }
    const id = typeof frame.id === "number" ? frame.id : undefined;
    if (id === undefined) return;
    const waiter = this.waiters.get(id);
    if (!waiter) return;
    this.waiters.delete(id);
    if (frame.error) {
      const message =
        typeof frame.error.message === "string"
          ? frame.error.message
          : "the Rust server refused it";
      const err = new Error(message) as Error & { code?: unknown };
      err.code = frame.error.code;
      waiter.reject(err);
      return;
    }
    waiter.resolve(frame.result);
  }

  private dispatchHostCallback(id: unknown, method: string, params: unknown): void {
    this.activeCallbacks += 1;
    this.options.ref();
    void this.options
      .handleHostCallback(method, params)
      .then((result) => {
        this.options.write({ jsonrpc: "2.0", id, result });
      })
      .catch((error: unknown) => {
        if (error instanceof HostHttpError) {
          this.options.write({
            jsonrpc: "2.0",
            id,
            error: {
              code: -32000,
              message: error.message,
              data: { code: error.code, outcomeUnknown: error.outcomeUnknown },
            },
          });
          return;
        }
        const message = error instanceof Error ? error.message : String(error);
        this.options.write({
          jsonrpc: "2.0",
          id,
          error: { code: -32000, message },
        });
      })
      .finally(() => {
        this.activeCallbacks = Math.max(0, this.activeCallbacks - 1);
        this.options.onSettled();
      });
  }
}
