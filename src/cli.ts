/**
 * The process entry point.
 *
 * `index.ts` calls `run()` and owns the final catch-and-exit boundary. `CommandLine` turns the
 * arguments into a command and flags without touching the process; `HostRunner` composes the
 * configuration loader, logger, backend factory, backend pool, transports, output streams and
 * signal handlers. The host itself handles CLI parsing, inbound transport (stdio or Streamable
 * HTTP + auth + CORS), and outbound HTTP/HTTPS (`host/http`), delegating all MCP tools, resources,
 * prompts, doctor, and encrypted secret management to a `CoreBackend`.
 */
import { serveStdio as defaultServeStdio } from "@modelcontextprotocol/server/stdio";
import { basename } from "node:path";

import { BackendPool } from "./backend/backend-pool.js";
import { RustCoreBackend, type RustCoreBackendOptions } from "./backend/rust-backend.js";
import {
  ConfigLoader,
  primarySystemId,
  resolveInboundApiKey,
  type HostConfig,
  type LoadedConfig,
} from "./core/config.js";
import { serveHttp as defaultServeHttp } from "./core/http-server.js";
import type { CoreBackend, DoctorReport, SecretResult } from "./kernel/core-contract.js";
import { AtlasError } from "./kernel/errors.js";
import { log, setLogLevel } from "./kernel/log.js";
import { createServer as defaultCreateServer } from "./mcp/server.js";

export type CliCommand = "doctor" | "serve" | "secret";

export interface CommandLineInit {
  command: CliCommand;
  args: string[];
  configPath: string | undefined;
  systemId: string | undefined;
  transportOverride: "stdio" | "http" | undefined;
}

export type CommandLineParseResult =
  { ok: true; commandLine: CommandLine } | { ok: false; message: string };

/**
 * Picks the subcommand out of the arguments, allowing host flags before it.
 *
 * Returns the offending argument when no command can be read, instead of letting a positional word
 * fall through to serve.
 */
function parseCommand(argv: readonly string[]): { command: CliCommand; args: string[] } | string {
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

/** Reads `--flag value` or `--flag=value` from the arguments, preserving their order. */
function flagValue(argv: readonly string[], flag: string): { value?: string; missing: boolean } {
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

/**
 * The parsed command line: command, arguments after it, host flags and a usage error.
 *
 * Parsing never writes or exits; the runner turns the result into the exact stderr line and exit
 * code the CLI has always produced.
 */
export class CommandLine {
  readonly command: CliCommand;
  readonly args: string[];
  readonly configPath: string | undefined;
  readonly systemId: string | undefined;
  readonly transportOverride: "stdio" | "http" | undefined;

  private constructor(init: CommandLineInit) {
    this.command = init.command;
    this.args = init.args;
    this.configPath = init.configPath;
    this.systemId = init.systemId;
    this.transportOverride = init.transportOverride;
  }

  static parse(argv: readonly string[]): CommandLineParseResult {
    if (argv[0] === "--help" || argv[0] === "-h" || argv[0] === "help") {
      return { ok: false, message: `unsupported command: ${argv[0]}` };
    }
    if (argv.includes("--help") || argv.includes("-h")) {
      return { ok: false, message: "unsupported command: --help" };
    }
    if (argv[0] === "--version" || argv[0] === "-V") {
      return { ok: false, message: `unsupported command: ${argv[0]}` };
    }
    const parsed = parseCommand(argv);
    if (typeof parsed === "string") {
      return { ok: false, message: `unsupported command: ${parsed}` };
    }
    const configFlag = flagValue(argv, "--config");
    if (configFlag.missing) {
      return { ok: false, message: "--config needs a path" };
    }
    const systemFlag = flagValue(argv, "--system");
    if (systemFlag.missing) {
      return { ok: false, message: "--system needs a system id" };
    }
    const transportOverride = argv.includes("--stdio")
      ? "stdio"
      : argv.includes("--http")
        ? "http"
        : undefined;
    return {
      ok: true,
      commandLine: new CommandLine({
        command: parsed.command,
        args: parsed.args,
        configPath: configFlag.value,
        systemId: systemFlag.value,
        transportOverride,
      }),
    };
  }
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

async function readAllStdin(): Promise<string | undefined> {
  if (process.stdin.isTTY) return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

export interface TextWriter {
  write(text: string): unknown;
}

export interface HostLogger {
  setLevel(level: string | undefined): void;
  info(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
}

const processLogger: HostLogger = {
  setLevel: (level) => setLogLevel(level),
  info: (message, fields) => log.info(message, fields),
  warn: (message, fields) => log.warn(message, fields),
};

export interface HostRunnerOptions {
  env?: NodeJS.ProcessEnv;
  configLoader?: ConfigLoader;
  logger?: HostLogger;
  backendFactory?: (options: RustCoreBackendOptions) => CoreBackend;
  stdout?: TextWriter;
  stderr?: TextWriter;
  readStdin?: () => Promise<string | undefined>;
  createServer?: typeof defaultCreateServer;
  serveHttp?: typeof defaultServeHttp;
  serveStdio?: typeof defaultServeStdio;
  onSignal?: (signal: NodeJS.Signals, handler: () => void) => void;
  exit?: (code: number) => void;
}

/**
 * Composes and runs one CLI command over injected collaborators.
 *
 * Expected failures (configuration, backend answers, usage) become the same stderr line and exit
 * code as before; unexpected failures reject so `index.ts` remains the catch-and-exit boundary.
 */
export class HostRunner {
  private readonly env: NodeJS.ProcessEnv;
  private readonly configLoader: ConfigLoader;
  private readonly logger: HostLogger;
  private readonly backendFactory: (options: RustCoreBackendOptions) => CoreBackend;
  private readonly stdout: TextWriter;
  private readonly stderr: TextWriter;
  private readonly readStdin: () => Promise<string | undefined>;
  private readonly createServer: typeof defaultCreateServer;
  private readonly serveHttp: typeof defaultServeHttp;
  private readonly serveStdio: typeof defaultServeStdio;
  private readonly onSignal: (signal: NodeJS.Signals, handler: () => void) => void;
  private readonly exit: (code: number) => void;

  constructor(options: HostRunnerOptions = {}) {
    this.env = options.env ?? process.env;
    this.configLoader = options.configLoader ?? new ConfigLoader({ env: this.env });
    this.logger = options.logger ?? processLogger;
    this.backendFactory = options.backendFactory ?? ((settings) => new RustCoreBackend(settings));
    this.stdout = options.stdout ?? process.stdout;
    this.stderr = options.stderr ?? process.stderr;
    this.readStdin = options.readStdin ?? readAllStdin;
    this.createServer = options.createServer ?? defaultCreateServer;
    this.serveHttp = options.serveHttp ?? defaultServeHttp;
    this.serveStdio = options.serveStdio ?? defaultServeStdio;
    this.onSignal =
      options.onSignal ??
      ((signal, handler) => {
        process.on(signal, handler);
      });
    this.exit = options.exit ?? ((code) => process.exit(code));
  }

  async run(commandLine: CommandLine): Promise<number | undefined> {
    if (commandLine.command === "secret") return this.runSecret(commandLine);
    if (commandLine.command === "doctor") return this.runDoctor(commandLine);
    return this.runServe(commandLine);
  }

  private async runSecret(commandLine: CommandLine): Promise<number> {
    try {
      let resolvedPath = commandLine.configPath;
      if (!resolvedPath) {
        try {
          resolvedPath = this.configLoader.findConfigPath();
        } catch {
          resolvedPath = undefined;
        }
      }
      const cleanArgs = stripHostFlags(commandLine.args);
      const secretInput = cleanArgs[0] === "set" ? await this.readStdin() : undefined;
      const backend = this.backendFactory({
        ...(resolvedPath ? { configPath: resolvedPath } : {}),
      });
      try {
        const result: SecretResult = await backend.secret(cleanArgs, secretInput);
        if (result.output) this.stdout.write(result.output);
        return result.exitCode;
      } finally {
        await backend.close();
      }
    } catch (error) {
      this.stderr.write(`abap-atlas: ${error instanceof Error ? error.message : String(error)}\n`);
      return 1;
    }
  }

  private async runDoctor(commandLine: CommandLine): Promise<number> {
    try {
      const loaded = this.configLoader.load(commandLine.configPath);
      applySystemOverride(loaded.config, commandLine.systemId, loaded.path);
      this.logger.setLevel(this.env["ABAP_ATLAS_LOG_LEVEL"] ?? loaded.config.server.logLevel);
      const backend = this.backendFactory({
        configPath: loaded.path,
        ...(commandLine.systemId ? { systemId: commandLine.systemId } : {}),
        allowedOrigins: loaded.config.allowedOrigins,
        originSystems: loaded.config.originSystems,
      });
      try {
        const report: DoctorReport = await backend.doctor();
        this.writeDoctorReport(loaded, report);
        return report.ok ? 0 : 1;
      } finally {
        await backend.close();
      }
    } catch (error) {
      this.stderr.write(`abap-atlas: ${error instanceof Error ? error.message : String(error)}\n`);
      return 1;
    }
  }

  private writeDoctorReport(loaded: LoadedConfig, report: DoctorReport): void {
    this.stdout.write(`config: ${loaded.path}\n`);
    for (const warning of loaded.warnings) this.stdout.write(`warning: ${warning}\n`);
    this.stdout.write(
      `primary system: ${report.primarySystem ?? primarySystemId(loaded.config)}\n`,
    );
    for (const sys of report.systems) {
      this.stdout.write(`policy ${sys.id} (${sys.mode}): ${sys.policySummary}\n`);
      if (sys.journal) this.stdout.write(`journal ${sys.id}: ${sys.journal}\n`);
      if (sys.backups) this.stdout.write(`backups ${sys.id}: ${sys.backups}\n`);
      if (sys.ok) {
        this.stdout.write(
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
        this.stdout.write(`fail ${sys.id}: ${msg}\n`);
      }
    }
  }

  private async runServe(commandLine: CommandLine): Promise<number | undefined> {
    let loaded: LoadedConfig;
    try {
      loaded = this.configLoader.load(commandLine.configPath);
      applySystemOverride(loaded.config, commandLine.systemId, loaded.path);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.stderr.write(`abap-atlas: ${message}\n`);
      return 1;
    }

    this.logger.setLevel(this.env["ABAP_ATLAS_LOG_LEVEL"] ?? loaded.config.server.logLevel);
    for (const warning of loaded.warnings) this.logger.warn(warning);

    const transport = commandLine.transportOverride ?? loaded.config.server.transport;
    loaded.config.server.transport = transport;

    // One backend per forwarded bearer: its cookies, CSRF token and locks belong to that identity.
    const pool = new BackendPool((bearer?: string) =>
      this.backendFactory({
        configPath: loaded.path,
        ...(commandLine.systemId ? { systemId: commandLine.systemId } : {}),
        allowedOrigins: loaded.config.allowedOrigins,
        originSystems: loaded.config.originSystems,
        ...(bearer ? { forwardedBearer: bearer } : {}),
      }),
    );

    const shutdown = async (signal: string): Promise<void> => {
      this.logger.info("shutting down", { signal });
      await pool.closeAll();
      this.exit(0);
    };
    this.onSignal("SIGINT", () => void shutdown("SIGINT"));
    this.onSignal("SIGTERM", () => void shutdown("SIGTERM"));

    if (transport === "http") {
      const apiKey = await resolveInboundApiKey(loaded.config);
      // Validate the native binary and the full configuration before the listener accepts traffic.
      await pool.shared().ensureInitialized();
      const handle = await this.serveHttp({
        config: loaded.config,
        ...(loaded.config.server.forwardBearer
          ? {
              build: async (bearer?: string) =>
                this.createServer({
                  serverName: loaded.config.server.name,
                  rust: pool.backend(bearer),
                }),
            }
          : {
              build: async () =>
                this.createServer({
                  serverName: loaded.config.server.name,
                  rust: pool.shared(),
                }),
            }),
        ...(apiKey ? { apiKey } : {}),
      });
      this.logger.info("ready", {
        config: basename(loaded.path),
        transport: "http",
        port: handle.port,
        ...servedSystems(loaded.config),
        primary: primarySystemId(loaded.config),
      });
      return undefined;
    }

    // Verify the native binary starts and passes manifest checks before accepting stdio MCP traffic.
    await pool.shared().ensureInitialized();
    this.serveStdio(async () =>
      this.createServer({
        serverName: loaded.config.server.name,
        rust: pool.shared(),
      }),
    );
    this.logger.info("ready", {
      config: basename(loaded.path),
      ...servedSystems(loaded.config),
      primary: primarySystemId(loaded.config),
    });
    return undefined;
  }
}

/**
 * Parses the arguments and runs the requested command. A numeric result is the exit code the
 * entry point must exit with; `undefined` means the server started and stays alive.
 */
export async function run(
  argv: string[] = process.argv.slice(2),
  options: HostRunnerOptions = {},
): Promise<number | undefined> {
  const parsed = CommandLine.parse(argv);
  if (!parsed.ok) {
    (options.stderr ?? process.stderr).write(`abap-atlas: ${parsed.message}\n`);
    return 1;
  }
  return new HostRunner(options).run(parsed.commandLine);
}
