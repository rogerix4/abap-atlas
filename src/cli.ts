/**
 * The process entry point.
 *
 * `index.ts` calls `run()`. The thin host handles CLI parsing, inbound transport (stdio or
 * Streamable HTTP + auth + CORS), and outbound HTTP/HTTPS (`host/http`), delegating all MCP tools,
 * resources, prompts, doctor, and encrypted secret management to the native Rust server over
 * `--host-bridge`.
 */
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { basename } from "node:path";

import {
  primarySystemId,
  findConfigPath,
  loadConfig,
  resolveInboundApiKey,
  type HostConfig,
} from "./core/config.js";
import { serveHttp } from "./core/http-server.js";
import { AtlasError } from "./kernel/errors.js";
import { log, setLogLevel } from "./kernel/log.js";
import { RustServer, rustServerProfile } from "./kernel/rust-server.js";
import { createServer } from "./mcp/server.js";

/**
 * Starts the server or one of its internal maintenance commands. Unknown commands are refused
 * instead of falling through to serve: this binary ships without a public usage command.
 */
function unsupportedCommand(value: string): never {
  process.stderr.write(`abap-atlas: unsupported command: ${value}\n`);
  process.exit(1);
}

const SERVE_FLAGS = ["--config", "--system", "--stdio", "--http"];

function isServeInvocation(argv: string[]): boolean {
  if (argv.length === 0) return true;
  const first = argv[0]!;
  if (first === "serve") return true;
  return SERVE_FLAGS.some((flag) => first === flag || first.startsWith(`${flag}=`));
}

/**
 * What the running server serves, as opposed to what the configuration file lists.
 *
 * A working copy keeps every entry it declares; a published build starts the development entries the
 * start list names and leaves the rest declared but unserved. Reporting the file's count would name
 * systems this build never connected to.
 */
function servedSystems(config: HostConfig): { systems: number; profile?: string } {
  const profile = rustServerProfile();
  // The start list is what this process starts; `[]` starts every configured system. The native
  // server is the one that drops any non-development entry a restricted build refuses.
  const started =
    config.startSystems.length === 0
      ? config.systems
      : config.systems.filter((system) => config.startSystems.includes(system.id));
  return {
    systems: started.length,
    ...(profile ? { profile } : {}),
  };
}

function applySystemOverride(
  config: HostConfig,
  systemId: string | undefined,
  configPath: string,
): void {
  if (!systemId) return;
  if (!config.systems.some((system) => system.id === systemId)) {
    throw new AtlasError(
      "E_INVALID_ARGUMENT",
      `--system "${systemId}" is not a configured system in ${configPath}`,
      `Known systems: ${config.systems.map((system) => system.id).join(", ")}.`,
    );
  }
  config.startSystems = [systemId];
}

async function readAllStdin(): Promise<string | undefined> {
  if (process.stdin.isTTY) return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function doctor(
  configPath: string | undefined,
  systemId: string | undefined,
): Promise<number> {
  const loaded = loadConfig(configPath);
  applySystemOverride(loaded.config, systemId, loaded.path);
  setLogLevel(process.env["ABAP_ATLAS_LOG_LEVEL"] ?? loaded.config.server.logLevel);
  const rust = new RustServer({
    configPath: loaded.path,
    ...(systemId ? { systemId } : {}),
    allowedOrigins: loaded.config.allowedOrigins,
    originSystems: loaded.config.originSystems,
  });
  try {
    const report = await rust.doctor();
    process.stdout.write(`config: ${loaded.path}\n`);
    for (const warning of loaded.warnings) process.stdout.write(`warning: ${warning}\n`);
    process.stdout.write(
      `primary system: ${report.primarySystem ?? primarySystemId(loaded.config)} (${report.profile ?? "native"})\n`,
    );
    for (const sys of report.systems) {
      process.stdout.write(`policy ${sys.id} (${sys.mode}): ${sys.policySummary}\n`);
      if (sys.ok) {
        process.stdout.write(
          `ok   ${sys.id} (${sys.mode}, client ${sys.client}): csrf ${sys.csrfPrefix ?? ""}..., ${sys.collections ?? 0} collections\n`,
        );
      } else {
        const msg = sys.error?.code
          ? `${sys.error.code}: ${sys.error.message ?? ""}`
          : (sys.error?.message ?? "failed");
        process.stdout.write(`fail ${sys.id}: ${msg}\n`);
      }
    }
    return report.ok ? 0 : 1;
  } finally {
    await rust.close();
  }
}

function stripHostFlags(args: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--config" || arg === "--system") {
      i += 1;
      continue;
    }
    if (arg.startsWith("--config=") || arg.startsWith("--system=")) {
      continue;
    }
    out.push(arg);
  }
  return out;
}

async function secretCommand(args: string[], configPath: string | undefined): Promise<number> {
  let resolvedPath = configPath;
  if (!resolvedPath) {
    try {
      resolvedPath = findConfigPath();
    } catch {
      resolvedPath = undefined;
    }
  }
  const cleanArgs = stripHostFlags(args);
  const secretInput = cleanArgs[0] === "set" ? await readAllStdin() : undefined;
  const rust = new RustServer({
    ...(resolvedPath ? { configPath: resolvedPath } : {}),
  });
  try {
    const result = await rust.secret(cleanArgs, secretInput);
    if (result.output) process.stdout.write(result.output);
    return result.exitCode;
  } finally {
    await rust.close();
  }
}

export async function run(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv[0] === "--help" || argv[0] === "-h" || argv[0] === "help") {
    unsupportedCommand(argv[0]);
  }
  if (argv.includes("--help") || argv.includes("-h")) {
    unsupportedCommand("--help");
  }
  if (argv[0] === "--version" || argv[0] === "-V") {
    unsupportedCommand(argv[0]);
  }
  const first = argv[0];
  const known =
    first === undefined || first === "serve" || first === "doctor" || first === "secret";
  if (!known && !isServeInvocation(argv)) {
    unsupportedCommand(first);
  }
  const command: "doctor" | "serve" | "secret" =
    first === "doctor" || first === "secret" ? first : "serve";
  const configIndex = argv.indexOf("--config");
  const configPath = configIndex >= 0 ? argv[configIndex + 1] : undefined;
  const systemIndex = argv.indexOf("--system");
  const systemId = systemIndex >= 0 ? argv[systemIndex + 1] : undefined;
  if (systemIndex >= 0 && (!systemId || systemId.startsWith("--"))) {
    process.stderr.write("abap-atlas: --system needs a system id\n");
    process.exit(1);
  }

  if (command === "secret") {
    try {
      const code = await secretCommand(argv.slice(1), configPath);
      process.exit(code);
    } catch (error) {
      process.stderr.write(
        `abap-atlas: ${error instanceof Error ? error.message : String(error)}\n`,
      );
      process.exit(1);
    }
  }

  if (command === "doctor") {
    let code: number;
    try {
      code = await doctor(configPath, systemId);
    } catch (error) {
      process.stderr.write(
        `abap-atlas: ${error instanceof Error ? error.message : String(error)}\n`,
      );
      process.exit(1);
    }
    process.exit(code);
  }

  let loaded;
  try {
    loaded = loadConfig(configPath);
    applySystemOverride(loaded.config, systemId, loaded.path);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`abap-atlas: ${message}\n`);
    process.exit(1);
  }

  setLogLevel(process.env["ABAP_ATLAS_LOG_LEVEL"] ?? loaded.config.server.logLevel);
  for (const warning of loaded.warnings) log.warn(warning);

  const transport = argv.includes("--stdio")
    ? "stdio"
    : argv.includes("--http")
      ? "http"
      : loaded.config.server.transport;
  loaded.config.server.transport = transport;

  // One native server per forwarded bearer: its cookies, CSRF token and locks belong to that
  // identity. A refreshed JWT is a new bearer, so the cache is bounded like any other - an
  // unbounded map would keep one idle native process per token a long-running deployment ever saw.
  const MAX_FORWARDED_SERVERS = 16;
  const instances = new Set<RustServer>();
  const bearerCache = new Map<string, RustServer>();
  const retire = (instance: RustServer): void => {
    instances.delete(instance);
    void instance.close().catch(() => undefined);
  };
  const makeRustServer = (bearer?: string): RustServer => {
    if (bearer) {
      const existing = bearerCache.get(bearer);
      if (existing) {
        // Refresh recency: the map's insertion order is the LRU order.
        bearerCache.delete(bearer);
        bearerCache.set(bearer, existing);
        return existing;
      }
    }
    const instance = new RustServer({
      configPath: loaded.path,
      ...(systemId ? { systemId } : {}),
      allowedOrigins: loaded.config.allowedOrigins,
      originSystems: loaded.config.originSystems,
      ...(bearer ? { forwardedBearer: bearer } : {}),
    });
    instances.add(instance);
    if (bearer) {
      bearerCache.set(bearer, instance);
      // Evict idle entries over the cap; a server with a request in flight is left until it is idle.
      for (const [token, candidate] of bearerCache) {
        if (bearerCache.size <= MAX_FORWARDED_SERVERS) break;
        if (token === bearer || candidate.busy()) continue;
        bearerCache.delete(token);
        retire(candidate);
      }
    }
    return instance;
  };
  const sharedRust = makeRustServer();

  const shutdown = async (signal: string): Promise<void> => {
    log.info("shutting down", { signal });
    await Promise.allSettled([...instances].map((instance) => instance.close()));
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  if (transport === "http") {
    const apiKey = await resolveInboundApiKey(loaded.config);
    const handle = await serveHttp({
      config: loaded.config,
      ...(loaded.config.server.forwardBearer
        ? {
            build: async (bearer?: string) =>
              createServer({
                serverName: loaded.config.server.name,
                rust: makeRustServer(bearer),
              }),
          }
        : {
            build: async () =>
              createServer({
                serverName: loaded.config.server.name,
                rust: sharedRust,
              }),
          }),
      ...(apiKey ? { apiKey } : {}),
    });
    log.info("ready", {
      config: basename(loaded.path),
      transport: "http",
      port: handle.port,
      ...servedSystems(loaded.config),
      primary: primarySystemId(loaded.config),
    });
    return;
  }

  // Verify the native binary starts and passes manifest checks before accepting stdio MCP traffic.
  await sharedRust.ensureInitialized();
  serveStdio(async () =>
    createServer({
      serverName: loaded.config.server.name,
      rust: sharedRust,
    }),
  );
  log.info("ready", {
    config: basename(loaded.path),
    ...servedSystems(loaded.config),
    primary: primarySystemId(loaded.config),
  });
}
