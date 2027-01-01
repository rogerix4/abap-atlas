/**
 * Bidirectional host bridge to the native Rust server (`atlas-server --host-bridge`).
 *
 * `native/<platform>/` carries `atlas-server[.exe]` and `manifest.json`; `NativeBinary` locates and
 * verifies it, `NativeProcess` owns the child process, `JsonRpcPeer` frames JSON-RPC and
 * `BrowserLauncher` opens the loopback auth URL. Outbound HTTP/HTTPS calls (`host/http`) are served
 * here on behalf of the Rust process using Node's TLS/CA configuration.
 */
import { BrowserLauncher } from "./browser-launcher.js";
import type {
  CoreBackend,
  DoctorReport,
  InitializeInfo,
  SecretResult,
  ToolContentBlock,
  ToolResult,
} from "./core-contract.js";
import { sendHostHttp } from "./host-http.js";
import { JsonRpcPeer } from "./json-rpc-peer.js";
import { log } from "./log.js";
import { NativeBinary } from "./native-binary.js";
import { NativeProcess } from "./native-process.js";
import { serverVersion } from "./version.js";

const DEFAULT_TOOL_TIMEOUT_MS = 360_000;
const defaultNativeBinary = new NativeBinary();

export interface RustServerOptions {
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
  return defaultNativeBinary.path();
}

/** Verifies `atlas-server[.exe]` against `manifest.json` when present beside the binary. */
export function verifyBinaryManifest(binaryFile: string): void {
  defaultNativeBinary.verify(binaryFile);
}

/** The ceiling for one tool call, read from `ABAP_ATLAS_TOOL_TIMEOUT_MS`; 0 disables it. */
export function toolTimeoutMs(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env["ABAP_ATLAS_TOOL_TIMEOUT_MS"];
  if (raw === undefined || raw.trim() === "") return DEFAULT_TOOL_TIMEOUT_MS;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return DEFAULT_TOOL_TIMEOUT_MS;
  return Math.floor(value);
}

function timeoutAnswer(ceilingMs: number): ToolResult {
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

export class RustServer implements CoreBackend {
  private readonly options: RustServerOptions;
  private readonly allowedOrigins: ReadonlySet<string>;
  private readonly originSystems: ReadonlyMap<string, string>;
  private readonly process: NativeProcess;
  private readonly peer: JsonRpcPeer;
  private readonly browser: BrowserLauncher;
  private initializedPromise: Promise<InitializeInfo | undefined> | undefined;

  constructor(options: RustServerOptions = {}) {
    this.options = options;
    this.allowedOrigins = options.allowedOrigins ?? new Set<string>();
    this.originSystems = options.originSystems ?? new Map<string, string>();
    this.browser = new BrowserLauncher({ openHandler: options.openHandler });
    const binary = new NativeBinary();
    this.process = new NativeProcess({
      binary,
      binaryPath: options.binaryPath,
      configPath: options.configPath,
      systemId: options.systemId,
      env: options.env,
      onStdout: (chunk) => {
        this.peer.receive(chunk);
        this.settle();
      },
      onFailure: (message) => this.failAll(message),
    });
    this.peer = new JsonRpcPeer({
      start: () => this.process.start(),
      ref: () => this.process.ref(),
      write: (frame) => this.process.write(frame),
      handleHostCallback: (method, params) => this.handleHostCallback(method, params),
      onSettled: () => this.settle(),
    });
  }

  private settle(): void {
    if (!this.peer.busy() && this.process.isRunning) this.process.unref();
  }

  private failAll(message: string): void {
    const detail = this.process.failureMessage(message);
    this.process.detach();
    this.initializedPromise = undefined;
    this.peer.failAll(detail);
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
      return this.browser.open(url);
    }

    throw new Error(`unsupported host callback method: ${method}`);
  }

  async ensureInitialized(): Promise<InitializeInfo | undefined> {
    if (!this.initializedPromise) {
      this.initializedPromise = (async () => {
        const result = await this.peer.request("initialize", {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "abap-atlas-host", version: serverVersion() },
          ...(this.options.forwardedBearer
            ? { forwardedBearer: this.options.forwardedBearer }
            : {}),
        });
        this.peer.notify("notifications/initialized", {});
        return result as InitializeInfo | undefined;
      })();
    }
    return this.initializedPromise;
  }

  async request(method: string, params?: unknown): Promise<unknown> {
    await this.ensureInitialized();
    return this.peer.request(method, params);
  }

  async toolList(): Promise<unknown[]> {
    const result = (await this.request("tools/list", {})) as { tools?: unknown } | undefined;
    return Array.isArray(result?.tools) ? (result.tools as unknown[]) : [];
  }

  async callTool(name: string, argumentsValue: unknown): Promise<ToolResult> {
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
    const content: ToolContentBlock[] = [];
    let dropped = 0;
    if (Array.isArray(result?.content)) {
      for (const item of result.content as unknown[]) {
        if (
          item !== null &&
          typeof item === "object" &&
          typeof (item as Record<string, unknown>)["type"] === "string"
        ) {
          content.push(item as ToolContentBlock);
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

  async doctor(): Promise<DoctorReport> {
    return (await this.request("atlas/doctor", {})) as DoctorReport;
  }

  async secret(args: string[], secretInput?: string): Promise<SecretResult> {
    return (await this.request("atlas/secret", {
      args,
      ...(secretInput === undefined ? {} : { secret: secretInput }),
    })) as SecretResult;
  }

  /** Whether a request is waiting for an answer; only an idle instance is safe to evict. */
  busy(): boolean {
    return this.peer.busy();
  }

  async close(): Promise<void> {
    if (!this.process.isRunning) return;
    this.initializedPromise = undefined;
    await this.process.close();
    this.peer.rejectAll("the Rust server was closed");
  }
}

export { BrowserLauncher, JsonRpcPeer, NativeBinary, NativeProcess };
