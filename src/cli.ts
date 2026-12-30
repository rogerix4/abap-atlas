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
import { RustServer } from "./kernel/rust-server.js";
import { createServer } from "./mcp/server.js";

/**
 * Starts the server or one of its internal maintenance commands. Unknown commands are refused
 * instead of falling through to serve: this binary ships without a public usage command.
 */
function unsupportedCommand(value: string): never {
  process.stderr.write(`abap-atlas: unsupported command: ${value}\n`);
  process.exit(1);
}

interface CommandLine {
  command: "doctor" | "serve" | "secret";
  args: string[];
}

/**
 * Picks the subcommand out of the arguments, allowing host flags before it.
 *
 * Returns the offending argument when no command can be read, instead of letting a positional word
 * fall through to serve.
 */
function parseCommand(argv: string[]): CommandLine | string {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "serve" || arg === "doctor" || arg === "secret") {
      return { command: arg, args: argv.slice(i + 1) };
    }
    if (arg === "--config" || arg === "--system") {
      const value = argv[i + 1];
      if (value !== undefined && !value.startsWith("--")) i += 1;
      continue;
    }
    if (arg.startsWith("--config=") || arg.startsWith("--system=")) continue;
    if (arg === "--stdio" || arg === "--http") continue;
    return arg;
  }
  return { command: "serve", args: [] };
}

/**
 * What the running server serves, as opposed to what the configuration file lists.
 *
 * The start list is what this process starts; `[]` starts every configured system.
 */
function servedSystems(config: HostConfig): { systems: number } {
  const started =
    config.startSystems.length === 0
      ? config.systems
      : config.systems.filter((system) => config.startSystems.includes(system.id));
  return { systems: started.length };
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
      `primary system: ${report.primarySystem ?? primarySystemId(loaded.config)}\n`,
    );
    for (const sys of report.systems) {
      process.stdout.write(`policy ${sys.id} (${sys.mode}): ${sys.policySummary}\n`);
      if (sys.journal) process.stdout.write(`journal ${sys.id}: ${sys.journal}\n`);
      if (sys.backups) process.stdout.write(`backups ${sys.id}: ${sys.backups}\n`);
      if (sys.ok) {
        process.stdout.write(
          `ok   ${sys.id} (${sys.mode}, client ${sys.client}): csrf ${sys.csrfPrefix ?? ""}..., ${sys.collections ?? 0} collections\n`,
        );
      } else {
        const error = sys.error;
        const msg =
          typeof error === "string"
            ? error
            : error?.code
              ? `${error.code}: ${error.message ?? ""}`
              : (error?.message ?? "failed");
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

/** Reads `--flag value` or `--flag=value` from the arguments, preserving their order. */
function flagValue(argv: string[], flag: string): { value?: string; missing: boolean } {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === flag) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        return { missing: true };
      }
      return { value, missing: false };
    }
    if (arg.startsWith(`${flag}=`)) {
      const value = arg.slice(flag.length + 1);
      return { value: value || undefined, missing: value.length === 0 };
    }
  }
  return { missing: false };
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
  const parsed = parseCommand(argv);
  if (typeof parsed === "string") unsupportedCommand(parsed);
  const { command, args } = parsed;
  const configFlag = flagValue(argv, "--config");
  if (configFlag.missing) {
    process.stderr.write("abap-atlas: --config needs a path\n");
    process.exit(1);
  }
  const configPath = configFlag.value;
  const systemFlag = flagValue(argv, "--system");
  if (systemFlag.missing) {
    process.stderr.write("abap-atlas: --system needs a system id\n");
    process.exit(1);
  }
  const systemId = systemFlag.value;

  if (command === "secret") {
    try {
      const code = await secretCommand(args, configPath);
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
  const createRustServer = (bearer?: string): RustServer => {
    const instance = new RustServer({
      configPath: loaded.path,
      ...(systemId ? { systemId } : {}),
      allowedOrigins: loaded.config.allowedOrigins,
      originSystems: loaded.config.originSystems,
      ...(bearer ? { forwardedBearer: bearer } : {}),
    });
    instances.add(instance);
    return instance;
  };
  const sharedRust = createRustServer();
  const makeRustServer = (bearer?: string): RustServer => {
    // No forwarded token means the shared identity: reusing it keeps one native process instead of
    // starting (and retaining) a new one for every request that carries no bearer.
    if (!bearer) return sharedRust;
    const existing = bearerCache.get(bearer);
    if (existing) {
      // Refresh recency: the map's insertion order is the LRU order.
      bearerCache.delete(bearer);
      bearerCache.set(bearer, existing);
      return existing;
    }
    const instance = createRustServer(bearer);
    bearerCache.set(bearer, instance);
    // Evict idle entries over the cap; a server with a request in flight is left until it is idle.
    for (const [token, candidate] of bearerCache) {
      if (bearerCache.size <= MAX_FORWARDED_SERVERS) break;
      if (token === bearer || candidate.busy()) continue;
      bearerCache.delete(token);
      retire(candidate);
    }
    return instance;
  };

  const shutdown = async (signal: string): Promise<void> => {
    log.info("shutting down", { signal });
    await Promise.allSettled([...instances].map((instance) => instance.close()));
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  if (transport === "http") {
    const apiKey = await resolveInboundApiKey(loaded.config);
    // Validate the native binary and the full configuration before the listener accepts traffic.
    await sharedRust.ensureInitialized();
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
