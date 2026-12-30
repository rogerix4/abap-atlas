/**
 * Bidirectional host bridge to the native Rust server (`atlas-server --host-bridge`).
 *
 * `native/<platform>/` carries `atlas-server[.exe]` and `manifest.json`. When the binary is launched
 * and `manifest.json` exists beside it, its byte length and SHA-256 are verified before spawning.
 * Outbound HTTP/HTTPS calls (`host/http`) are served here on behalf of the Rust process using Node's
 * TLS/CA configuration.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { AtlasError } from "./errors.js";
import { HostHttpError, sendHostHttp } from "./host-http.js";
import { log } from "./log.js";
import { serverVersion } from "./version.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const PLATFORM = `${process.platform}-${process.arch}`;
const SUFFIX = process.platform === "win32" ? ".exe" : "";
const NAMES = [`atlas-server${SUFFIX}`];
const DEFAULT_TOOL_TIMEOUT_MS = 360_000;

/** Native processes currently running, killed once if the host process exits. */
const liveChildren = new Set<ChildProcess>();
let exitHookInstalled = false;

function trackChild(child: ChildProcess): void {
  liveChildren.add(child);
  child.once("exit", () => liveChildren.delete(child));
  if (exitHookInstalled) return;
  exitHookInstalled = true;
  process.once("exit", () => {
    for (const running of liveChildren) {
      try {
        running.kill();
      } catch {
        /* already exited */
      }
    }
  });
}

/** One tool answer in the shape the MCP layer takes. */
interface ToolAnswer {
  content: Array<Record<string, unknown>>;
  structuredContent?: unknown;
  isError?: boolean;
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

interface ManifestFileEntry {
  name: string;
  bytes: number;
  sha256: string;
}

interface BinaryManifest {
  schema?: number;
  platform?: string;
  files?: ManifestFileEntry[];
}

interface RustServerOptions {
  configPath?: string;
  systemId?: string;
  allowedOrigins?: ReadonlySet<string>;
  /** Origin to system id, so a failed exchange can name the system it was meant for. */
  originSystems?: ReadonlyMap<string, string>;
  binaryPath?: string;
  forwardedBearer?: string;
  env?: NodeJS.ProcessEnv;
  openHandler?: (url: string) => Promise<boolean> | boolean;
}

/** The server this host would start, or `undefined` when this platform has no build. */
export function rustServerPath(): string | undefined {
  const directory = join(HERE, "..", "native", PLATFORM);
  for (const name of NAMES) {
    const candidate = join(directory, name);
    const pending = `${candidate}.pending`;
    // A build that ran while the previous server still held the image leaves the new binary beside
    // the locked one. Swap it in when the old process is gone; when it is not, launch the pending
    // copy directly, so one restart is enough instead of a rebuild after the process exits.
    if (existsSync(pending)) {
      try {
        renameSync(pending, candidate);
        return candidate;
      } catch {
        return pending;
      }
    }
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

/** Verifies `atlas-server[.exe]` against `manifest.json` when present beside the binary. */
export function verifyBinaryManifest(binaryFile: string): void {
  // A pending copy carries the same manifest entry as the file it replaces: the suffix is a build
  // detail, not a second binary.
  const name = basename(binaryFile).replace(/\.pending$/, "");
  const manifestPath = join(dirname(binaryFile), "manifest.json");
  if (!existsSync(manifestPath)) return;

  let manifest: BinaryManifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as BinaryManifest;
  } catch (error) {
    throw new AtlasError(
      "E_INTERNAL",
      `cannot parse binary manifest ${manifestPath}: ${(error as Error).message}`,
      "Reinstall abap-atlas or regenerate manifest.json.",
    );
  }
  const entry = manifest.files?.find((item) => item.name === name);
  if (!entry) {
    throw new AtlasError(
      "E_INTERNAL",
      `manifest.json in ${dirname(binaryFile)} does not list ${name}`,
      "Reinstall abap-atlas or regenerate manifest.json.",
    );
  }
  const size = statSync(binaryFile).size;
  if (size !== entry.bytes) {
    throw new AtlasError(
      "E_INTERNAL",
      `${name} size mismatch (${size} bytes, manifest expects ${entry.bytes})`,
      "Reinstall abap-atlas; the native binary appears truncated or modified.",
    );
  }
  const digest = createHash("sha256").update(readFileSync(binaryFile)).digest("hex");
  if (digest !== entry.sha256) {
    throw new AtlasError(
      "E_INTERNAL",
      `${name} sha256 mismatch`,
      "Reinstall abap-atlas; the native binary failed integrity verification.",
    );
  }
}

function unavailable(): AtlasError {
  return new AtlasError(
    "E_UNSUPPORTED",
    `the Rust server is not built for ${PLATFORM}`,
    "Build native binaries for this platform or install a distribution carrying src/native/<platform>/.",
    { platform: PLATFORM, looked: NAMES },
  );
}

/** The ceiling for one tool call, read from `ABAP_ATLAS_TOOL_TIMEOUT_MS`; 0 disables it. */
export function toolTimeoutMs(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env["ABAP_ATLAS_TOOL_TIMEOUT_MS"];
  if (raw === undefined || raw.trim() === "") return DEFAULT_TOOL_TIMEOUT_MS;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return DEFAULT_TOOL_TIMEOUT_MS;
  return Math.floor(value);
}

function timeoutAnswer(ceilingMs: number): ToolAnswer {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({
          ok: false,
          code: "E_TIMEOUT",
          message: `the tool call exceeded its ${ceilingMs} ms ceiling and may still be running in the SAP system`,
          nextAction:
            "Confirm a write by reading it back, narrow a read (smaller maxResults, a filter, fewer objects), or raise ABAP_ATLAS_TOOL_TIMEOUT_MS (0 disables it).",
        }),
      },
    ],
    isError: true,
  };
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

function openLocalBrowser(url: string): boolean {
  try {
    let command: string;
    let args: string[];
    if (process.platform === "win32") {
      command = "cmd.exe";
      args = ["/c", "start", "", url];
    } else if (process.platform === "darwin") {
      command = "open";
      args = [url];
    } else {
      command = "xdg-open";
      args = [url];
    }
    const browser = spawn(command, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    browser.on("error", () => undefined);
    browser.unref();
    return true;
  } catch {
    return false;
  }
}

export class RustServer {
  private readonly options: RustServerOptions;
  private readonly allowedOrigins: ReadonlySet<string>;
  private readonly originSystems: ReadonlyMap<string, string>;
  private readonly waiters = new Map<number, Waiter>();
  private readonly stderrLines: string[] = [];
  private child: ChildProcess | undefined;
  private buffer = "";
  private nextId = 1;
  private activeCallbacks = 0;
  private initializedPromise: Promise<unknown> | undefined;

  constructor(options: RustServerOptions = {}) {
    this.options = options;
    this.allowedOrigins = options.allowedOrigins ?? new Set<string>();
    this.originSystems = options.originSystems ?? new Map<string, string>();
  }

  private settle(): void {
    if (this.waiters.size === 0 && this.activeCallbacks === 0 && this.child) {
      hold(this.child, false);
    }
  }

  private failAll(message: string): void {
    const pending = [...this.waiters.values()];
    this.waiters.clear();
    this.child = undefined;
    this.buffer = "";
    this.initializedPromise = undefined;
    const detail =
      this.stderrLines.length > 0 ? `${message}: ${this.stderrLines.join(" | ")}` : message;
    for (const waiter of pending) waiter.reject(new Error(detail));
  }

  private writeFrame(frame: Record<string, unknown>): void {
    const running = this.child;
    if (!running || !running.stdin || running.stdin.destroyed) return;
    running.stdin.write(`${JSON.stringify(frame)}\n`);
  }

  private start(): ChildProcess {
    if (this.child) return this.child;
    const file = this.options.binaryPath ?? rustServerPath();
    if (!file || !existsSync(file)) throw unavailable();
    verifyBinaryManifest(file);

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
      this.buffer += chunk;
      let boundary = this.buffer.indexOf("\n");
      while (boundary >= 0) {
        const line = this.buffer.slice(0, boundary).trim();
        this.buffer = this.buffer.slice(boundary + 1);
        if (line !== "") this.onLine(line);
        boundary = this.buffer.indexOf("\n");
      }
      this.settle();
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
      if (this.child === started) this.failAll(message);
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
    trackChild(started);
    return started;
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
    if (this.child) hold(this.child, true);
    void this.handleHostCallback(method, params)
      .then((result) => {
        this.writeFrame({ jsonrpc: "2.0", id, result });
      })
      .catch((error: unknown) => {
        if (error instanceof HostHttpError) {
          this.writeFrame({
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
        this.writeFrame({
          jsonrpc: "2.0",
          id,
          error: { code: -32000, message },
        });
      })
      .finally(() => {
        this.activeCallbacks = Math.max(0, this.activeCallbacks - 1);
        this.settle();
      });
  }

  private async handleHostCallback(method: string, params: unknown): Promise<unknown> {
    if (method === "host/http") {
      const raw = (params ?? {}) as {
        url?: unknown;
        method?: unknown;
        headers?: unknown;
        bodyBase64?: unknown;
        timeoutMs?: unknown;
        maxResponseBytes?: unknown;
      };
      const headers: Array<[string, string]> = Array.isArray(raw.headers)
        ? raw.headers
            .filter((pair): pair is [unknown, unknown] => Array.isArray(pair) && pair.length >= 2)
            .map(([k, v]) => [String(k), String(v)])
        : [];
      const bodyB64 = typeof raw.bodyBase64 === "string" ? raw.bodyBase64 : "";
      const reply = await sendHostHttp(
        {
          url: String(raw.url ?? ""),
          method: String(raw.method ?? "GET"),
          headers,
          body: Buffer.from(bodyB64, "base64"),
          timeoutMs: typeof raw.timeoutMs === "number" ? raw.timeoutMs : 45_000,
          maxResponseBytes:
            typeof raw.maxResponseBytes === "number" ? raw.maxResponseBytes : 64 * 1024 * 1024,
        },
        this.allowedOrigins,
        this.originSystems,
      );
      return {
        status: reply.status,
        headers: reply.headers,
        bodyBase64: reply.body.toString("base64"),
      };
    }

    if (method === "host/open") {
      const url = String(((params ?? {}) as { url?: unknown }).url ?? "");
      if (!/^http:\/\/127\.0\.0\.1:\d+\/auth\/[0-9a-f]+$/i.test(url)) {
        throw new Error("refusing to open non-local auth URL");
      }
      if (this.options.openHandler) {
        return { opened: Boolean(await this.options.openHandler(url)) };
      }
      if (
        process.env["ABAP_ATLAS_NO_BROWSER"] === "1" ||
        process.env["CI"] !== undefined ||
        process.env["NODE_TEST_CONTEXT"] !== undefined
      ) {
        return { opened: false };
      }
      return { opened: openLocalBrowser(url) };
    }

    throw new Error(`unsupported host callback method: ${method}`);
  }

  private rawRequest(method: string, params?: unknown): Promise<unknown> {
    const running = this.start();
    const id = this.nextId;
    this.nextId += 1;
    const answer = new Promise<unknown>((resolve, reject) => {
      this.waiters.set(id, { resolve, reject });
    });
    hold(running, true);
    this.writeFrame({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });
    return answer;
  }

  async ensureInitialized(): Promise<unknown> {
    if (!this.initializedPromise) {
      this.initializedPromise = (async () => {
        const result = await this.rawRequest("initialize", {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "abap-atlas-host", version: serverVersion() },
          ...(this.options.forwardedBearer
            ? { forwardedBearer: this.options.forwardedBearer }
            : {}),
        });
        this.writeFrame({ jsonrpc: "2.0", method: "notifications/initialized", params: {} });
        return result;
      })();
    }
    return this.initializedPromise;
  }

  async request(method: string, params?: unknown): Promise<unknown> {
    await this.ensureInitialized();
    return this.rawRequest(method, params);
  }

  async toolList(): Promise<unknown[]> {
    const result = (await this.request("tools/list", {})) as { tools?: unknown } | undefined;
    return Array.isArray(result?.tools) ? (result.tools as unknown[]) : [];
  }

  async callTool(name: string, argumentsValue: unknown): Promise<ToolAnswer> {
    type RawToolResult =
      { content?: unknown; structuredContent?: unknown; isError?: unknown } | undefined;
    const pending = this.request("tools/call", {
      name,
      arguments: argumentsValue ?? {},
    }) as Promise<RawToolResult>;
    let result: RawToolResult;
    const ceiling = toolTimeoutMs();
    if (ceiling <= 0) {
      result = await pending;
    } else {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const expired = new Promise<"expired">((resolve) => {
        timer = setTimeout(() => resolve("expired"), ceiling);
      });
      try {
        const raced = await Promise.race([pending, expired]);
        if (raced === "expired") {
          // The Rust call keeps its waiter so a busy instance is not retired; the answer, if it
          // arrives, is ignored by the settled race.
          void pending.catch(() => undefined);
          return timeoutAnswer(ceiling);
        }
        result = raced;
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    }
    // The Rust boundary owns the content blocks. Keep every typed block (text, image, audio,
    // resource_link, resource) and ignore only an item that is not a block at all; dropping a block
    // the model needs would turn a real answer into an empty one.
    const content: Array<Record<string, unknown>> = [];
    let dropped = 0;
    if (Array.isArray(result?.content)) {
      for (const item of result.content as unknown[]) {
        if (
          item !== null &&
          typeof item === "object" &&
          typeof (item as Record<string, unknown>)["type"] === "string"
        ) {
          content.push(item as Record<string, unknown>);
        } else {
          dropped += 1;
        }
      }
    }
    if (dropped > 0)
      log.warn("dropped malformed content item(s) from Rust tool result", { dropped });
    // `structuredContent` is any JSON value: an object, an array or a scalar is passed through as it
    // arrived, so the host can decide how to render it.
    const structured = result?.structuredContent;
    return {
      content,
      ...(structured !== undefined ? { structuredContent: structured } : {}),
      ...(result?.isError === true ? { isError: true } : {}),
    };
  }

  async resourcesList(): Promise<unknown> {
    return this.request("resources/list", {});
  }

  async resourceTemplatesList(): Promise<unknown> {
    return this.request("resources/templates/list", {});
  }

  async readResource(uri: string): Promise<unknown> {
    return this.request("resources/read", { uri });
  }

  async promptsList(): Promise<unknown> {
    return this.request("prompts/list", {});
  }

  async getPrompt(name: string, args?: unknown): Promise<unknown> {
    return this.request("prompts/get", {
      name,
      ...(args === undefined ? {} : { arguments: args }),
    });
  }

  async doctor(): Promise<{
    primarySystem?: string;
    ok: boolean;
    systems: Array<{
      id: string;
      mode: string;
      client: string;
      policySummary: string;
      ok: boolean;
      csrfPrefix?: string;
      collections?: number;
      journal?: string | null;
      backups?: string | null;
      error?: string | { code?: string; message?: string; nextAction?: string };
    }>;
  }> {
    return (await this.request("atlas/doctor", {})) as {
      primarySystem?: string;
      ok: boolean;
      systems: Array<{
        id: string;
        mode: string;
        client: string;
        policySummary: string;
        ok: boolean;
        csrfPrefix?: string;
        collections?: number;
        journal?: string | null;
        backups?: string | null;
        error?: string | { code?: string; message?: string; nextAction?: string };
      }>;
    };
  }

  async secret(
    args: string[],
    secretInput?: string,
  ): Promise<{ exitCode: number; output: string }> {
    return (await this.request("atlas/secret", {
      args,
      ...(secretInput === undefined ? {} : { secret: secretInput }),
    })) as { exitCode: number; output: string };
  }

  /** Whether a request is waiting for an answer; only an idle instance is safe to evict. */
  busy(): boolean {
    return this.waiters.size > 0 || this.activeCallbacks > 0;
  }

  async close(): Promise<void> {
    const running = this.child;
    if (!running) return;
    this.child = undefined;
    this.initializedPromise = undefined;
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
    const pending = [...this.waiters.values()];
    this.waiters.clear();
    for (const waiter of pending) waiter.reject(new Error("the Rust server was closed"));
  }
}
