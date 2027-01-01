/**
 * Thin host configuration loader.
 *
 * The native server parses and enforces every SAP system detail, policy gate and SQL rule. The
 * host only reads enough of the file to locate it, configure the inbound MCP listener (stdio or
 * HTTP + auth + CORS), resolve `server.auth.apiKey`, and build the outbound HTTP origin allowlist.
 *
 * The mutable file shape is parsed by `ConfigLoader`; the loaded result is a `HostConfigModel`
 * value object that answers the host-level questions (primary system, served count and inbound
 * shared secret). The exported functions are thin facades kept for existing callers.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

import { AtlasError } from "../kernel/errors.js";

export type SystemMode = "dev" | "qas" | "prd";

export type InboundAuthConfig =
  | { mode: "none" }
  | { mode: "apiKey"; apiKey: string }
  | { mode: "jwt"; jwksUrl: string; issuer?: string; audience?: string; requiredScopes?: string[] };

/** Alias used by the nested server settings object. */
export type InboundAuth = InboundAuthConfig;

export interface CorsConfig {
  allowedOrigins: string[];
  allowCredentials: boolean;
  maxAgeSeconds: number;
}

/** Alias used by the nested server settings object. */
export type CorsSettings = CorsConfig;

export interface OutputSettings {
  format: "md" | "json";
}

export type AuthConfig =
  | { type: "basic" }
  | { type: "oauth2"; tokenUrl: string; scope?: string }
  | { type: "bearer"; token?: string; forwarded?: boolean };

export interface HostSystemEntry {
  id: string;
  mode: SystemMode;
  endpointUrl: string;
  auth: AuthConfig;
}

export interface ServerSettings {
  name: string;
  logLevel: string;
  transport: "stdio" | "http";
  host: string;
  port: number;
  auth: InboundAuth;
  forwardBearer: boolean;
  cors: CorsSettings;
  output: OutputSettings;
}

export interface HostConfig {
  server: ServerSettings;
  /**
   * The ids of the systems this process starts, in file order; the first one is what a call that
   * omits `system` addresses. `[]` starts every configured system.
   */
  startSystems: string[];
  systems: HostSystemEntry[];
  allowedOrigins: ReadonlySet<string>;
  /** Which system an origin belongs to, so a network failure can name it rather than only a host. */
  originSystems: ReadonlyMap<string, string>;
  /**
   * Behavior methods are optional on the exported interface so existing plain-object fixtures stay
   * assignable; `HostConfigModel` implements them for every configuration produced by `loadConfig`.
   */
  primarySystemId?(): string;
  servedSystemCount?(): number;
  configuredSystemCount?(): number;
  resolveInboundApiKey?(): Promise<string | undefined>;
}

/**
 * Resolves the inbound shared secret and validates credential references.
 *
 * The inbound secret takes the same reference check as an outbound credential: a literal in the
 * configuration file is refused at load time. References are resolved lazily by the HTTP setup.
 */
export class CredentialReference {
  problem(value: string, kind: string): string | undefined {
    const separator = value.indexOf(":");
    if (separator <= 0) {
      return `${kind} must be a credential reference (env:NAME or file:path), not a literal`;
    }
    const scheme = value.slice(0, separator).toLowerCase();
    const raw = value.slice(0, separator);
    const target = value.slice(separator + 1);
    if (target.trim().length === 0) return `${kind} has an empty reference target`;
    if (scheme === "env" || scheme === "file") return undefined;
    return `${kind} uses the unsupported scheme "${raw}"; use env: or file:`;
  }

  async resolve(ref: string): Promise<string> {
    const separator = ref.indexOf(":");
    if (separator <= 0) {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        `"${ref}" is not a credential reference`,
        'Use "env:NAME" or "file:path".',
      );
    }
    const scheme = ref.slice(0, separator);
    const target = ref.slice(separator + 1);

    if (scheme === "env") {
      const value = process.env[target];
      if (!value) {
        throw new AtlasError(
          "E_AUTH",
          `environment variable "${target}" is not set`,
          `Set ${target}, or switch the reference to file:.`,
        );
      }
      return value;
    }

    if (scheme === "file") {
      const path =
        target === "~" || target.startsWith("~/") || target.startsWith("~\\")
          ? expandHomePath(target, homedir())
          : target;
      try {
        const first = readFileSync(path, "utf8").split(/\r?\n/, 1)[0]?.trim() ?? "";
        if (first.length === 0) throw new Error("empty");
        return first;
      } catch {
        throw new AtlasError(
          "E_AUTH",
          `cannot read secret file ${path}`,
          "Check the path and that the first line holds the secret.",
        );
      }
    }

    throw new AtlasError(
      "E_INVALID_ARGUMENT",
      `unsupported credential scheme "${scheme}"`,
      "Use env: or file:.",
    );
  }
}

const credentialReference = new CredentialReference();

function normalizeMode(value: unknown): SystemMode {
  if (value === "dev" || value === "qas" || value === "prd") return value;
  return "prd";
}

/** True for a listener only this machine can reach (`localhost`, `::1`, `127.0.0.0/8`). */
function isLoopbackHost(host: string): boolean {
  const value = host.trim().toLowerCase();
  return (
    value === "localhost" ||
    value === "::1" ||
    value === "[::1]" ||
    /^127(?:\.\d{1,3}){3}$/.test(value)
  );
}

function expandHomePath(path: string, home: string): string {
  if (path === "~") return home;
  if (path.startsWith("~/") || path.startsWith("~\\")) return join(home, path.slice(2));
  return path;
}

/**
 * `http://myhost.example:8000/sap/bc/adt` -> `http://<host>:8000`.
 *
 * The same shape the native server writes: the scheme and the port are what a caller can act on, and
 * the host - a customer's own name or address - is never echoed into an answer or a log.
 */
function redactEndpoint(url: string): string {
  const trimmed = url.trim();
  const at = trimmed.indexOf("://");
  if (at <= 0) return "<endpoint>";
  const scheme = trimmed.slice(0, at);
  const rest = trimmed.slice(at + 3);
  let authority = rest.split(/[/?#]/)[0] ?? "";
  const credentials = authority.lastIndexOf("@");
  if (credentials >= 0) authority = authority.slice(credentials + 1);
  const port = /:(\d+)$/.exec(authority);
  return `${scheme}://<host>${port ? `:${port[1]}` : ""}`;
}

function originOf(url: string, where: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new AtlasError(
      "E_INVALID_ARGUMENT",
      `${where} is not a valid URL: ${redactEndpoint(url)}`,
      "Write a full http:// or https:// URL.",
    );
  }
  // `new URL("host.example:44300")` parses, with `host.example:` as the scheme. The native server
  // refuses that file, and a host that accepted it would build an allowlist no request could match.
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AtlasError(
      "E_INVALID_ARGUMENT",
      `${where} is not an http or https URL: ${redactEndpoint(url)}`,
      "Write a full http:// or https:// URL.",
    );
  }
  return parsed.origin;
}

export interface ConfigLoaderOptions {
  cwd?: () => string;
  env?: NodeJS.ProcessEnv;
  homeDir?: () => string;
  /** Injectable file reader; defaults to `node:fs.readFileSync`. */
  readFile?: (path: string, encoding?: "utf8") => string | Buffer;
}

export interface LoadedConfig {
  config: HostConfigModel;
  path: string;
  warnings: string[];
}

/**
 * Locates, parses and validates the host configuration.
 *
 * The loader owns the JSONC scanner, the candidate path search, the defaults and every validation
 * message. Public free functions call a shared default loader so environment and working directory
 * are read at call time, exactly like the previous module-level functions.
 */
export class ConfigLoader {
  private readonly cwd: () => string;
  private readonly configuredEnv: NodeJS.ProcessEnv | undefined;
  private readonly homeDir: () => string;
  private readonly readFile: (path: string, encoding?: "utf8") => string | Buffer;

  constructor(options: ConfigLoaderOptions = {}) {
    this.cwd = options.cwd ?? (() => process.cwd());
    this.configuredEnv = options.env;
    this.homeDir = options.homeDir ?? (() => homedir());
    this.readFile =
      options.readFile ??
      ((path, encoding) => (encoding ? readFileSync(path, encoding) : readFileSync(path)));
  }

  private env(): NodeJS.ProcessEnv {
    return this.configuredEnv ?? process.env;
  }

  private expandHome(path: string): string {
    return expandHomePath(path, this.homeDir());
  }

  stripJsonc(text: string): string {
    let out = "";
    let inString = false;
    let inLine = false;
    let inBlock = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!;
      const next = text[i + 1];

      if (inLine) {
        if (ch === "\n") {
          inLine = false;
          out += ch;
        }
        continue;
      }
      if (inBlock) {
        if (ch === "*" && next === "/") {
          inBlock = false;
          i++;
        }
        continue;
      }
      if (inString) {
        out += ch;
        if (ch === "\\") {
          out += next ?? "";
          i++;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
        out += ch;
        continue;
      }
      if (ch === "/" && next === "/") {
        inLine = true;
        i++;
        continue;
      }
      if (ch === "/" && next === "*") {
        inBlock = true;
        i++;
        continue;
      }
      out += ch;
    }

    return this.stripTrailingCommas(out);
  }

  /**
   * Removes a comma that stands before a closing brace or bracket, leaving the rest alone.
   *
   * The scan tracks string state exactly as `stripJsonc` does: a comma inside a string is the string's
   * own content, not punctuation. Without this a value such as `"a,}"` silently loaded as `"a}"` - a
   * configuration the caller never wrote.
   */
  private stripTrailingCommas(text: string): string {
    let out = "";
    let inString = false;
    let escaped = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!;
      if (inString) {
        out += ch;
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
        out += ch;
        continue;
      }
      if (ch === ",") {
        let lookahead = i + 1;
        while (lookahead < text.length && /\s/.test(text[lookahead]!)) lookahead++;
        if (text[lookahead] === "}" || text[lookahead] === "]") continue;
      }
      out += ch;
    }
    return out;
  }

  findConfigPath(explicit?: string): string {
    if (explicit) {
      const expanded = this.expandHome(explicit);
      return isAbsolute(expanded) ? expanded : resolve(this.cwd(), expanded);
    }
    const configured = this.env()["ABAP_ATLAS_CONFIG"];
    if (configured) return this.expandHome(configured);

    const cwd = this.cwd();
    for (const candidate of CONFIG_CANDIDATES) {
      const path = join(cwd, candidate);
      try {
        this.readFile(path);
        return path;
      } catch {
        /* try the next candidate */
      }
    }
    const home = join(this.homeDir(), ".abap-atlas", "config.jsonc");
    try {
      this.readFile(home);
      return home;
    } catch {
      /* no user-level configuration */
    }
    throw new AtlasError(
      "E_INVALID_ARGUMENT",
      `No configuration file found. Looked for ${CONFIG_CANDIDATES.join(", ")} in ${cwd}, then ${home}.`,
      "Create abap-atlas.config.jsonc, or pass --config <path>, or set ABAP_ATLAS_CONFIG.",
    );
  }

  private parseAuth(raw: Record<string, unknown>, systemId: string): AuthConfig {
    // A key that used to carry a reference is refused by name rather than ignored: a deployment that
    // still writes `secret` would otherwise believe it had pinned an entry that nothing reads.
    for (const retired of ["secret", "username", "password"]) {
      if (raw?.[retired] !== undefined && raw?.[retired] !== null) {
        throw new AtlasError(
          "E_INVALID_ARGUMENT",
          `system "${systemId}": auth.${retired} is not a configuration key`,
          'Credentials are managed by this server. Write `auth` as `{ "type": "basic" }` and call `adt_auth_login` once; the entry is created, named and replaced here.',
          { system: systemId, field: `auth.${retired}` },
        );
      }
    }
    const type = String(raw?.["type"] ?? "basic").toLowerCase();
    if (type === "oauth2") {
      if (!raw?.["tokenUrl"]) {
        throw new AtlasError(
          "E_INVALID_ARGUMENT",
          `system "${systemId}" uses auth.type=oauth2 but is missing tokenUrl`,
          'Write the token endpoint, e.g. `"tokenUrl": "https://issuer.example/oauth/token"`. The client id and secret are typed into the sign-in form.',
          { system: systemId, field: "auth.tokenUrl" },
        );
      }
      for (const retired of ["clientId", "clientSecret"]) {
        if (raw?.[retired] !== undefined && raw?.[retired] !== null) {
          throw new AtlasError(
            "E_INVALID_ARGUMENT",
            `system "${systemId}": auth.${retired} is not a configuration key`,
            "The client id and client secret are entered in the sign-in form and stored in this machine's credential store; the file carries the endpoint and the scope only.",
            { system: systemId, field: `auth.${retired}` },
          );
        }
      }
      return {
        type: "oauth2",
        tokenUrl: String(raw["tokenUrl"]),
        ...(raw["scope"] ? { scope: String(raw["scope"]) } : {}),
      };
    }
    if (type === "bearer") {
      // The file cannot state a token either: a bearer is handed in by the caller, or this node has no
      // way to send one.
      return { type: "bearer" };
    }
    if (type !== "basic" && type !== "interactive") {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        `system "${systemId}" has auth.type="${type}", which is not basic, oauth2 or bearer`,
        "Set `auth.type` to one of `basic`, `oauth2` or `bearer` - see docs/CONFIGURATION.md for the shape of each.",
        { system: systemId, field: "auth.type" },
      );
    }
    // `interactive` was the old spelling of "ask on first use"; it means the same thing.
    return { type: "basic" };
  }

  private parseServer(raw: Record<string, unknown> | undefined): ServerSettings {
    const transport =
      String(raw?.["transport"] ?? "stdio").toLowerCase() === "http" ? "http" : "stdio";
    const authRaw = (raw?.["auth"] ?? {}) as Record<string, unknown>;
    const mode = String(authRaw["mode"] ?? "none").toLowerCase();
    let auth: InboundAuth;
    if (mode === "apiKey" || mode === "apikey") {
      if (!authRaw["apiKey"]) {
        throw new AtlasError(
          "E_INVALID_ARGUMENT",
          "server.auth.mode=apiKey needs apiKey",
          "Add `server.apiKey`, or choose a different `server.auth.mode`.",
        );
      }
      // The inbound secret is a secret, so it takes the same reference check as an outbound one, at load
      // time: a listener that accepts a literal shared secret in the configuration file is the same
      // mistake as a plaintext password, one layer out.
      const apiKey = String(authRaw["apiKey"]);
      const problem = credentialReference.problem(apiKey, "the inbound shared secret");
      if (problem) {
        throw new AtlasError(
          "E_INVALID_ARGUMENT",
          `server.auth.apiKey: ${problem}`,
          "Give a reference, never the secret itself: env:NAME or file:path.",
          { field: "server.auth.apiKey" },
        );
      }
      auth = { mode: "apiKey", apiKey };
    } else if (mode === "jwt") {
      if (!authRaw["jwksUrl"]) {
        throw new AtlasError(
          "E_INVALID_ARGUMENT",
          "server.auth.mode=jwt needs jwksUrl",
          "Use the JWKS URI of the issuer, e.g. https://<subdomain>.authentication.<region>.hana.ondemand.com/token_keys for XSUAA.",
        );
      }
      const requiredScopes = Array.isArray(authRaw["requiredScopes"])
        ? authRaw["requiredScopes"].map(String)
        : undefined;
      auth = {
        mode: "jwt",
        jwksUrl: String(authRaw["jwksUrl"]),
        ...(authRaw["issuer"] ? { issuer: String(authRaw["issuer"]) } : {}),
        ...(authRaw["audience"] ? { audience: String(authRaw["audience"]) } : {}),
        ...(requiredScopes !== undefined ? { requiredScopes } : {}),
      };
    } else if (mode === "none") {
      auth = { mode: "none" };
    } else {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        `server.auth.mode="${String(authRaw["mode"])}" is not none, apiKey or jwt`,
        "Set `server.auth.mode` to `none` (loopback only), `apiKey` or `jwt` - see docs/CONFIGURATION.md section 9.",
        { field: "server.auth.mode" },
      );
    }
    const corsRaw = (raw?.["cors"] ?? {}) as Record<string, unknown>;
    const allowedOrigins = Array.isArray(corsRaw["allowedOrigins"])
      ? corsRaw["allowedOrigins"]
          .map((entry) => String(entry).trim())
          .filter((entry) => entry.length > 0)
      : [];
    const allowCredentials = corsRaw["allowCredentials"] === true;
    if (allowCredentials && allowedOrigins.includes("*")) {
      // Browsers refuse the combination anyway; refusing it here says why.
      // internal-invariant: config load runs before any tool exists; doctor prints this message.
      throw new Error(
        'server.cors: allowCredentials cannot be combined with the origin "*" - name the origins instead',
      );
    }
    const host = String(raw?.["host"] ?? "127.0.0.1");
    // `auth.mode=none` is documented as "loopback only", and an unauthenticated listener that holds
    // SAP credentials is a foothold for anyone on the network. Nothing checked the host before, so
    // `transport=http` + `host=0.0.0.0` + no auth block served every tool to the LAN.
    if (transport === "http" && auth.mode === "none" && !isLoopbackHost(host)) {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        `server.transport=http with server.auth.mode=none is only allowed on a loopback listener, and server.host is "${host}"`,
        "Set server.auth to apiKey or jwt, or bind server.host to 127.0.0.1 / ::1.",
        { host },
      );
    }
    return {
      name: String(raw?.["name"] ?? "abap-atlas"),
      logLevel: String(raw?.["logLevel"] ?? this.env()["ABAP_ATLAS_LOG"] ?? "info"),
      transport,
      host,
      port: Number(raw?.["port"] ?? 3000),
      auth,
      forwardBearer: raw?.["forwardBearer"] === true,
      cors: {
        allowedOrigins,
        allowCredentials,
        maxAgeSeconds: Number(corsRaw["maxAgeSeconds"] ?? 600),
      },
      output: this.parseOutput(raw?.["output"]),
    };
  }

  /**
   * `server.output.format`: the answer format a tool uses when the call does not name one.
   *
   * A value this server does not implement is refused at load time rather than defaulted, because a
   * deployment that wrote `"format": "yaml"` would otherwise silently get Markdown back.
   */
  private parseOutput(raw: unknown): OutputSettings {
    const source = (raw ?? {}) as Record<string, unknown>;
    const format = String(source["format"] ?? "json").toLowerCase();
    if (format !== "md" && format !== "json") {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        `server.output.format must be "md" or "json", got ${JSON.stringify(source["format"])}`,
        'Use "md" for compact readable text, or "json" for the structured document.',
        { format: source["format"] },
      );
    }
    return { format };
  }

  /**
   * `startSystems`: the ids of the systems this process starts, in file order.
   *
   * The native server owns the rule and refuses a list that names an undeclared system at start-up;
   * the host reads the same key to answer the primary system and to warn early. The key holds an
   * array because the process starts a **set** of systems, and `[]` starts every configured system.
   */
  private parseStartSystems(
    root: Record<string, any>,
    systems: HostSystemEntry[],
    warnings: string[],
  ): string[] {
    const value = root["startSystems"] as unknown;
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        `startSystems must be an array of system ids, got ${JSON.stringify(value)}`,
        'Write it as "startSystems": ["s4-dev"], or [] to start every configured system.',
      );
    }
    const ids: string[] = [];
    for (const entry of value) {
      const id = typeof entry === "string" ? entry.trim() : "";
      if (!id) {
        throw new AtlasError(
          "E_INVALID_ARGUMENT",
          `startSystems lists ${JSON.stringify(entry)}, which is not a system id`,
          'Every entry names a `systems[].id`, e.g. "startSystems": ["s4-dev", "s4-qas"].',
        );
      }
      if (!ids.includes(id)) ids.push(id);
    }
    for (const id of ids) {
      if (!systems.some((system) => system.id === id)) {
        warnings.push(
          `${id} is listed in startSystems but is not a configured system; it is not started.`,
        );
      }
    }
    return ids;
  }

  load(explicitPath?: string): LoadedConfig {
    const path = this.findConfigPath(explicitPath);
    let raw: string;
    try {
      const content = this.readFile(path, "utf8");
      raw = typeof content === "string" ? content : content.toString("utf8");
    } catch {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        `cannot read configuration ${path}`,
        "Check the path and its permissions; `abap-atlas.config.example.jsonc` shows the shape that file must have.",
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(this.stripJsonc(raw));
    } catch (error) {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        `configuration ${path} is not valid JSON: ${(error as Error).message}`,
        "JSONC allows comments and trailing commas but not single quotes; fix the syntax where the parser said it failed.",
      );
    }

    const root = parsed as Record<string, any>;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        "configuration must be a JSON object",
        "Copy `abap-atlas.config.example.jsonc` as a starting point.",
      );
    }
    if (!Array.isArray(root["systems"]) || root["systems"].length === 0) {
      throw new AtlasError(
        "E_INVALID_ARGUMENT",
        "configuration has no systems[]",
        "Add at least one system entry.",
      );
    }

    const warnings: string[] = [];
    const allowedOrigins = new Set<string>();
    const originSystems = new Map<string, string>();
    /** One origin can serve two systems that share a host, so the label keeps both names. */
    const labelOrigin = (origin: string, id: string): void => {
      const held = originSystems.get(origin);
      originSystems.set(origin, held === undefined || held === id ? id : `${held}, ${id}`);
    };
    const systems: HostSystemEntry[] = root["systems"].map((entry: any, index: number) => {
      const id = String(entry?.id ?? "").trim();
      if (!id) {
        throw new AtlasError(
          "E_INVALID_ARGUMENT",
          `systems[${index}] has no id`,
          "Give every entry of `systems` an `id` - it is the value tools take as `system`.",
        );
      }
      const endpoint = entry?.endpoint ?? {};
      if (!endpoint.url) {
        throw new AtlasError(
          "E_INVALID_ARGUMENT",
          `system "${id}" has no endpoint.url`,
          "Add `endpoint.url` with scheme, host, port and base path.",
        );
      }
      const endpointUrl = String(endpoint.url).replace(/\/+$/, "");
      const endpointOrigin = originOf(endpointUrl, `system "${id}" endpoint.url`);
      allowedOrigins.add(endpointOrigin);
      labelOrigin(endpointOrigin, id);
      const auth = this.parseAuth(entry.auth, id);
      if (auth.type === "oauth2") {
        const tokenOrigin = originOf(auth.tokenUrl, `system "${id}" auth.tokenUrl`);
        allowedOrigins.add(tokenOrigin);
        labelOrigin(tokenOrigin, id);
      }
      return {
        id,
        mode: normalizeMode(entry.mode),
        endpointUrl,
        auth,
      };
    });

    const config = new HostConfigModel({
      server: this.parseServer(root["server"]),
      startSystems: this.parseStartSystems(root, systems, warnings),
      systems,
      allowedOrigins,
      originSystems,
    });

    return { config, path, warnings };
  }
}

const CONFIG_CANDIDATES = ["abap-atlas.config.jsonc", "abap-atlas.config.json"];
const defaultConfigLoader = new ConfigLoader();

export function stripJsonc(text: string): string {
  return defaultConfigLoader.stripJsonc(text);
}

export function findConfigPath(explicit?: string): string {
  return defaultConfigLoader.findConfigPath(explicit);
}

export function loadConfig(explicitPath?: string): LoadedConfig {
  return defaultConfigLoader.load(explicitPath);
}

function resolveInboundApiKeyOf(config: HostConfig): Promise<string | undefined> {
  return config.server.auth.mode === "apiKey"
    ? credentialReference.resolve(config.server.auth.apiKey)
    : Promise.resolve(undefined);
}

function primarySystemIdOf(config: HostConfig): string {
  for (const id of config.startSystems) {
    if (config.systems.some((system) => system.id === id)) return id;
  }
  return config.systems[0]!.id;
}

/**
 * The loaded host configuration as a value object.
 *
 * The data fields stay plain objects/sets so existing callers and `deepEqual` fixtures see the
 * exact same values; the methods answer host-level questions over those fields.
 */
export class HostConfigModel implements HostConfig {
  server: ServerSettings;
  startSystems: string[];
  systems: HostSystemEntry[];
  allowedOrigins: ReadonlySet<string>;
  originSystems: ReadonlyMap<string, string>;

  constructor(init: HostConfig) {
    this.server = init.server;
    this.startSystems = init.startSystems;
    this.systems = init.systems;
    this.allowedOrigins = init.allowedOrigins;
    this.originSystems = init.originSystems;
  }

  primarySystemId(): string {
    return primarySystemIdOf(this);
  }

  servedSystemCount(): number {
    return this.startSystems.length === 0
      ? this.systems.length
      : this.systems.filter((system) => this.startSystems.includes(system.id)).length;
  }

  configuredSystemCount(): number {
    return this.systems.length;
  }

  resolveInboundApiKey(): Promise<string | undefined> {
    return resolveInboundApiKeyOf(this);
  }
}

/**
 * The value-object constructor under the existing interface name: `new HostConfig(data)` yields a
 * `HostConfigModel`, while the `HostConfig` type remains the structural data shape used by fixtures.
 */
export const HostConfig = HostConfigModel;

/** The inbound shared secret, resolved from its reference. */
export async function resolveInboundApiKey(config: HostConfig): Promise<string | undefined> {
  if (typeof config.resolveInboundApiKey === "function") return config.resolveInboundApiKey();
  return resolveInboundApiKeyOf(config);
}

export function primarySystemId(config: HostConfig): string {
  if (typeof config.primarySystemId === "function") return config.primarySystemId();
  return primarySystemIdOf(config);
}
