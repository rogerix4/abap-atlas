/**
 * Streamable HTTP transport.
 *
 * stdio is the default because it needs nothing: one process, one user, no listener. HTTP mode
 * exists for the deployments stdio cannot serve (a shared instance behind a gateway, a container
 * with many callers, a client that only speaks HTTP) and it therefore needs two things stdio gets
 * from the operating system for free: an inbound identity and a per-caller SAP credential.
 *
 * Inbound: `server.auth` is `none` (loopback only), `apiKey` (a shared secret) or `jwt` (an RS256
 * token verified against the issuer's JWKS, which is what XSUAA and IAS hand out).
 *
 * Outbound: with `server.forwardBearer`, the caller's own `Authorization: Bearer` becomes the SAP
 * credential, so a request runs under that user's SAP authorisations instead of a shared technical
 * user. An Atlas is bound to one identity (cookies, CSRF, locks), so a forwarded token gets its own.
 */
import { createHash } from "node:crypto";
import {
  createServer as createHttpServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";

import {
  createMcpHandler,
  localhostAllowedHostnames,
  validateHostHeader,
  validateOriginHeader,
  type McpServer,
} from "@modelcontextprotocol/server";

import { JwtVerifier } from "./auth.js";
import type { CorsConfig, HostConfig, InboundAuthConfig } from "./config.js";
import { log } from "../kernel/log.js";

export interface HttpServeOptions {
  config: HostConfig;
  /** Builds a server for one caller; `bearer` is the caller's token when forwarding is on. */
  build: (bearer?: string) => McpServer | Promise<McpServer>;
  /** The inbound shared secret, already resolved from its reference. */
  apiKey?: string;
}

export interface HttpServerHandle {
  port: number;
  close: () => Promise<void>;
}

export interface TransportRefusal {
  status: number;
  body: { error: string };
}

export type InboundVerdict =
  { ok: true; token?: string } | { ok: false; status: number; message: string };

/**
 * The CORS policy for one listener.
 *
 * The Origin gate compares **hostnames** (the SDK's validator takes hostnames only), while the exact
 * origin still decides whether `Access-Control-Allow-Origin` is sent, so a browser on
 * `http://app.example` is refused by CORS even though the origin gate lets the request through: the
 * gate exists to stop any foreign page from driving the server, the CORS answer decides what a
 * browser may read. `*` turns the gate off and is answered with `*` only when credentials are off.
 */
export class CorsPolicy {
  private readonly cors: CorsConfig;

  constructor(cors: CorsConfig) {
    this.cors = cors;
  }

  /**
   * The `Origin` hostnames this deployment will serve, or `undefined` when every origin is allowed.
   *
   * `*` is not a wildcard to the SDK (it compares literally), and it is a deliberate operator choice
   * in this configuration, so it turns the gate off instead of silently never matching.
   */
  allowedOriginHostnames(): string[] | undefined {
    if (this.cors.allowedOrigins.includes("*")) return undefined;
    const hostnames: string[] = [];
    for (const origin of this.cors.allowedOrigins) {
      try {
        const { hostname } = new URL(origin);
        if (hostname) hostnames.push(hostname);
      } catch {
        // A malformed entry cannot be matched by any browser origin; the CORS answer will ignore it too.
      }
    }
    return hostnames;
  }

  /**
   * The CORS headers for one request, or none.
   *
   * Nothing is sent unless `server.cors.allowedOrigins` names an origin: the endpoint is called with
   * the user's SAP credential, so a page in any origin that could call it would be a CSRF surface.
   * `vary: origin` goes with an allowlist even when the origin was *not* allowed, so a cache cannot
   * hand one origin's decision to another.
   */
  headersFor(origin: string | undefined, requestHeaders?: string): Record<string, string> {
    const cors = this.cors;
    if (!origin || cors.allowedOrigins.length === 0) return {};
    const wildcard = cors.allowedOrigins.includes("*");
    if (!wildcard && !cors.allowedOrigins.includes(origin)) return { vary: "origin" };
    const headers: Record<string, string> = {
      "access-control-allow-origin": wildcard && !cors.allowCredentials ? "*" : origin,
      vary: "origin",
      // The streamable transport answers with a session id the browser caller has to send back.
      "access-control-expose-headers": "mcp-session-id, mcp-protocol-version",
    };
    if (cors.allowCredentials) headers["access-control-allow-credentials"] = "true";
    if (requestHeaders) {
      // A preflight names what the real request wants; answering that is what lets the browser send it.
      headers["access-control-allow-methods"] = "GET, POST, DELETE, OPTIONS";
      headers["access-control-allow-headers"] = requestHeaders;
      headers["access-control-max-age"] = String(cors.maxAgeSeconds);
    }
    return headers;
  }
}

/**
 * The Host/Origin transport guard.
 *
 * Refuses requests a browser should never have been able to send:
 *
 * - **DNS rebinding.** A page on `evil.example` resolves that name to `127.0.0.1` and posts to
 *   `http://evil.example:<port>/mcp`. The socket arrives on loopback, so binding to `127.0.0.1`
 *   alone does not stop it; the `Host` header still says `evil.example`. The official ABAP-side
 *   server answers exactly this with `DNSRebindingProtectionFilter:24-56` (400 plus a JSON error
 *   when `Host` is neither `localhost` nor `127.0.0.1`). This check is applied when
 *   `server.auth.mode` is `none`, because that mode's whole promise is "loopback only"; an
 *   authenticated deployment may legitimately sit behind a gateway under any hostname.
 * - **Cross-site requests.** A browser always sends `Origin` on a cross-origin `POST`. With no
 *   allowlist that answer has to be "no": the endpoint holds SAP credentials, and a tool call
 *   mutates the system even when CORS stops the page from *reading* the answer. The SDK entry is
 *   deliberately validation-free and says to put these two checks in front of it
 *   (`createMcpHandler` documentation), which is what this object is.
 */
export class InboundRequestGuard {
  private readonly config: HostConfig;
  private readonly cors: CorsPolicy;

  constructor(config: HostConfig) {
    this.config = config;
    this.cors = new CorsPolicy(config.server.cors);
  }

  check(request: IncomingMessage): TransportRefusal | undefined {
    if (this.config.server.auth.mode === "none") {
      const host = validateHostHeader(request.headers.host, localhostAllowedHostnames());
      if (!host.ok) {
        return {
          status: 400,
          body: {
            error: `invalid Host header: ${request.headers.host ?? "(none)"}; this listener only answers to localhost`,
          },
        };
      }
    }
    const allowed = this.cors.allowedOriginHostnames();
    if (allowed !== undefined) {
      const origin = validateOriginHeader(request.headers.origin, allowed);
      if (!origin.ok) {
        return {
          status: 403,
          body: {
            error:
              allowed.length === 0
                ? `this endpoint does not accept browser requests; set server.cors.allowedOrigins to allow the origin ${request.headers.origin ?? "(none)"}`
                : `the origin ${request.headers.origin ?? "(none)"} is not allowed; add it to server.cors.allowedOrigins`,
          },
        };
      }
    }
    return undefined;
  }
}

/**
 * Response hardening shared by every answer.
 *
 * An MCP endpoint answers JSON that a browser may render, sits behind a gateway that may forget to
 * harden it, and holds SAP credentials in its own configuration, so the hardening belongs here
 * rather than in the deployment: `nosniff` stops a browser from reinterpreting the body,
 * `frame-options`/`frame-ancestors` stop it being embedded (clickjacking a tool call),
 * `no-store` keeps tool answers out of a shared cache, and the referrer is dropped because a
 * request path may carry an object name.
 *
 * HSTS depends on the transport, not on the configuration: a browser ignores it over plain HTTP, so
 * it is sent when this connection is TLS or when a proxy in front says the browser saw HTTPS
 * (`x-forwarded-proto: https`). A forged header can only add HSTS to a plain connection, which the
 * browser then ignores, so trusting it costs nothing.
 */
export class HttpHardening {
  /** Headers every answer carries. */
  securityHeaders(options: { https: boolean }): Record<string, string> {
    return {
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "content-security-policy":
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      "referrer-policy": "no-referrer",
      "cache-control": "no-store",
      "cross-origin-resource-policy": "same-origin",
      ...(options.https
        ? { "strict-transport-security": "max-age=31536000; includeSubDomains" }
        : {}),
    };
  }

  /** Whether the browser reached this server over TLS, directly or through a proxy. */
  isHttps(request: IncomingMessage): boolean {
    if ((request.socket as { encrypted?: boolean }).encrypted === true) return true;
    const forwarded = String(request.headers["x-forwarded-proto"] ?? "")
      .split(",")[0]
      ?.trim()
      .toLowerCase();
    return forwarded === "https";
  }

  headersFor(request: IncomingMessage): Record<string, string> {
    return this.securityHeaders({ https: this.isHttps(request) });
  }

  /**
   * The `cache-control` an answer goes out with.
   *
   * The transport needs `no-transform` (a proxy must not rewrite an SSE stream) and marks its answers
   * `no-cache`; this server needs `no-store`, because a tool answer carries SAP data and must not be
   * written to any cache. `writeHead` would let the handler's value win, which silently dropped the
   * `no-store` the hardening promises, so the two are combined here.
   */
  cacheControlFor(handlerValue: string | undefined): string {
    const directives = new Set(
      ["no-store", "no-cache", "no-transform"].concat(
        (handlerValue ?? "")
          .split(",")
          .map((part) => part.trim())
          .filter((part) => part.length > 0),
      ),
    );
    return [...directives].join(", ");
  }
}

/**
 * Inbound authentication for one listener: bearer/x-api-key extraction, constant-time shared-secret
 * comparison and RS256 JWT verification through `JwtVerifier`.
 */
export class InboundAuthenticator {
  private readonly verifier: JwtVerifier;

  constructor(options: { verifier?: JwtVerifier } = {}) {
    this.verifier = options.verifier ?? new JwtVerifier();
  }

  /** Reads the credential from either accepted header form. */
  static bearerOf(request: Request): string | undefined {
    const header = request.headers.get("authorization");
    if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7).trim() || undefined;
    const apiKey = request.headers.get("x-api-key");
    return apiKey?.trim() || undefined;
  }

  bearerOf(request: Request): string | undefined {
    return InboundAuthenticator.bearerOf(request);
  }

  /** Constant-time comparison, so a wrong key cannot be recovered from response timing. */
  sameSecret(candidate: string, expected: string): boolean {
    const left = createHash("sha256").update(candidate).digest();
    const right = createHash("sha256").update(expected).digest();
    return left.length === right.length && left.equals(right);
  }

  /**
   * Verifies one inbound request. Returns the caller's bearer token, which becomes the SAP
   * credential when forwarding is on, or a refusal.
   */
  async authorize(
    request: Request,
    config: HostConfig,
    apiKey: string | undefined,
  ): Promise<InboundVerdict> {
    const auth: InboundAuthConfig = config.server.auth;
    const token = InboundAuthenticator.bearerOf(request);
    if (auth.mode === "none") {
      // Loopback only: an open listener that holds SAP credentials is a foothold.
      return { ok: true, ...(token ? { token } : {}) };
    }
    if (!token) return { ok: false, status: 401, message: "missing bearer token" };
    if (auth.mode === "apiKey") {
      if (!apiKey)
        return { ok: false, status: 500, message: "server.auth.apiKey could not be resolved" };
      if (!this.sameSecret(token, apiKey))
        return { ok: false, status: 403, message: "the API key does not match" };
      return { ok: true };
    }
    try {
      const claims = await this.verifier.verify(token, {
        jwksUrl: auth.jwksUrl,
        ...(auth.issuer ? { issuer: auth.issuer } : {}),
        ...(auth.audience ? { audience: auth.audience } : {}),
        ...(auth.requiredScopes ? { requiredScopes: auth.requiredScopes } : {}),
      });
      log.debug("inbound token accepted", { subject: claims.user_name ?? claims.sub ?? "unknown" });
      // The SAP system validates the same token; this server only proves who issued it.
      return { ok: true, ...(config.server.forwardBearer ? { token } : {}) };
    } catch (error) {
      return { ok: false, status: 401, message: (error as Error).message };
    }
  }
}

/**
 * The largest request body this listener buffers, in bytes.
 *
 * An MCP call carries source text and SQL, so 16 MB is generous for a real request while keeping a
 * single unauthenticated caller from spending the process's memory. Checked from `Content-Length`
 * before the first chunk and again while reading, because a header can lie or be absent.
 */
export const MAX_REQUEST_BYTES = 16 * 1024 * 1024;

class PayloadTooLarge extends Error {
  constructor(readonly limit: number) {
    super(`request body exceeds ${limit} bytes`);
    this.name = "PayloadTooLarge";
  }
}

function send(
  response: ServerResponse,
  status: number,
  body: string,
  headers: Record<string, string> = {},
): void {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(body);
}

/**
 * Owns the Node HTTP server and its request pipeline for one listener.
 *
 * Every exchange runs the same order: hardening and CORS headers, transport guard, preflight,
 * unauthenticated health/OAuth metadata, body-cap adapter and web `Request`, inbound auth, then one
 * MCP handler per exchange and the combined answer headers. Errors become the listener's JSON
 * refusal or the 413 drain path without changing status, header or body bytes.
 */
export class HttpListener {
  private readonly options: HttpServeOptions;
  private readonly config: HostConfig;
  private readonly hardening = new HttpHardening();
  private readonly corsPolicy: CorsPolicy;
  private readonly guard: InboundRequestGuard;
  private readonly authenticator: InboundAuthenticator;
  private readonly server: Server;

  constructor(options: HttpServeOptions) {
    this.options = options;
    this.config = options.config;
    this.corsPolicy = new CorsPolicy(this.config.server.cors);
    this.guard = new InboundRequestGuard(this.config);
    this.authenticator = new InboundAuthenticator();
    this.server = createHttpServer((request, response) => {
      void this.handle(request, response);
    });
  }

  async listen(): Promise<HttpServerHandle> {
    const handle = this.server;
    await new Promise<void>((resolve, reject) => {
      handle.once("error", reject);
      handle.listen(this.config.server.port, this.config.server.host, () => {
        handle.off("error", reject);
        resolve();
      });
    });
    const address = handle.address();
    const port = typeof address === "object" && address ? address.port : this.config.server.port;
    log.info("http transport listening", {
      host: this.config.server.host,
      port,
      auth: this.config.server.auth.mode,
      forwardBearer: this.config.server.forwardBearer,
    });

    return {
      port,
      close: () =>
        new Promise<void>((resolve) => {
          handle.close(() => resolve());
        }),
    };
  }

  /** The OAuth protected-resource metadata for this listener (RFC 9728). */
  private protectedResourceMetadata(requestUrl: URL): Record<string, unknown> {
    const origin = requestUrl.origin;
    const auth = this.config.server.auth;
    const authorizationServers =
      auth.mode === "jwt" ? [auth.issuer ?? new URL(auth.jwksUrl).origin] : [];
    return {
      resource: `${origin}/mcp`,
      bearer_methods_supported: ["header"],
      resource_name: "abap-atlas",
      ...(authorizationServers.length > 0 ? { authorization_servers: authorizationServers } : {}),
      ...(auth.mode === "jwt" && auth.requiredScopes && auth.requiredScopes.length > 0
        ? { scopes_supported: auth.requiredScopes }
        : {}),
      resource_documentation: "https://github.com/rogerix4/abap-atlas",
    };
  }

  /** Adapts a Node request to the web `Request` the MCP handler takes. */
  private async toWebRequest(request: IncomingMessage): Promise<Request> {
    const declared = Number(request.headers["content-length"] ?? Number.NaN);
    if (Number.isFinite(declared) && declared > MAX_REQUEST_BYTES) {
      request.resume();
      throw new PayloadTooLarge(MAX_REQUEST_BYTES);
    }
    const body = await new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      let settled = false;
      const finish = (): boolean => {
        if (settled) return false;
        settled = true;
        request.off("data", onData);
        request.off("end", onEnd);
        request.off("aborted", onAborted);
        // The error listener stays attached: a late ECONNRESET must not become an uncaught event.
        return true;
      };
      const onData = (chunk: Buffer): void => {
        total += chunk.length;
        if (total > MAX_REQUEST_BYTES) {
          // Pause instead of destroying the socket: the 413 answer still has to reach the caller.
          request.pause();
          if (finish()) reject(new PayloadTooLarge(MAX_REQUEST_BYTES));
          return;
        }
        chunks.push(chunk);
      };
      const onEnd = (): void => {
        if (finish()) resolve(Buffer.concat(chunks));
      };
      const onError = (error: Error): void => {
        if (finish()) reject(error);
      };
      const onAborted = (): void => {
        if (finish()) reject(new Error("request aborted"));
      };
      request.on("data", onData);
      request.once("end", onEnd);
      request.once("error", onError);
      request.once("aborted", onAborted);
    });
    const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "127.0.0.1"}`);
    const headers = new Headers();
    for (const [key, value] of Object.entries(request.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) for (const item of value) headers.append(key, item);
      else headers.set(key, value);
    }
    const method = (request.method ?? "GET").toUpperCase();
    const payload = method === "GET" || method === "HEAD" ? undefined : body;
    return new Request(url, { method, headers, ...(payload ? { body: payload } : {}) });
  }

  /**
   * Discards a bounded remainder of an oversized body after the 413 has been written.
   *
   * Closing a socket with unread bytes in its receive buffer answers with a reset, which can discard
   * the 413 before the client reads it. Draining lets the sender finish, and the cap keeps a client
   * that never stops from holding the connection indefinitely.
   */
  private drainRemaining(request: IncomingMessage): void {
    let drained = 0;
    const onData = (chunk: Buffer): void => {
      drained += chunk.length;
      if (drained > MAX_REQUEST_BYTES) {
        request.off("data", onData);
        request.destroy();
      }
    };
    request.on("error", () => undefined);
    request.on("data", onData);
    request.resume();
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const started = Date.now();
    try {
      // Before anything else, and before any answer is shaped: a request a browser should never
      // have sent must not reach a tool, and must not leave the hardening to the error path.
      const harden = this.hardening.securityHeaders({ https: this.hardening.isHttps(request) });

      const origin = request.headers.origin;
      const preflight =
        request.method === "OPTIONS" &&
        request.headers["access-control-request-method"] !== undefined;
      const cors = this.corsPolicy.headersFor(
        origin,
        preflight
          ? String(
              request.headers["access-control-request-headers"] ??
                "authorization, content-type, mcp-session-id, mcp-protocol-version",
            )
          : undefined,
      );
      for (const [key, value] of Object.entries({ ...harden, ...cors }))
        response.setHeader(key, value);

      const refused = this.guard.check(request);
      if (refused) {
        send(response, refused.status, JSON.stringify(refused.body));
        log.warn("inbound request refused by the transport guard", {
          status: refused.status,
          origin: origin ?? "(none)",
          host: request.headers.host ?? "(none)",
          reason: refused.body.error,
        });
        return;
      }
      if (preflight) {
        if (Object.keys(cors).length === 0) {
          send(
            response,
            403,
            JSON.stringify({
              error: "this origin is not allowed; set server.cors.allowedOrigins",
            }),
          );
          log.warn("cors preflight refused", { origin: origin ?? "(none)" });
          return;
        }
        response.writeHead(204);
        response.end();
        return;
      }
      if (request.method === "GET" && (request.url ?? "").startsWith("/health")) {
        send(
          response,
          200,
          JSON.stringify({ ok: true, systems: this.config.systems.length, transport: "http" }),
        );
        return;
      }
      const requestUrl = new URL(
        request.url ?? "/",
        `${this.hardening.isHttps(request) ? "https" : "http"}://${request.headers.host ?? "127.0.0.1"}`,
      );
      if (
        request.method === "GET" &&
        requestUrl.pathname === "/.well-known/oauth-protected-resource"
      ) {
        send(response, 200, JSON.stringify(this.protectedResourceMetadata(requestUrl)));
        return;
      }
      const webRequest = await this.toWebRequest(request);
      const verdict = await this.authenticator.authorize(
        webRequest,
        this.config,
        this.options.apiKey,
      );
      if (!verdict.ok) {
        const metadata = new URL("/.well-known/oauth-protected-resource", requestUrl).toString();
        send(response, verdict.status, JSON.stringify({ error: verdict.message }), {
          "www-authenticate": `Bearer realm="abap-atlas", resource_metadata="${metadata}"`,
        });
        log.warn("inbound request refused", { status: verdict.status, reason: verdict.message });
        return;
      }
      // One handler per exchange: a forwarded token is a different identity, and the server it
      // builds dereferences that identity's own Atlas.
      const handler = createMcpHandler(() => this.options.build(verdict.token), {
        onerror: (error) => log.error("mcp handler error", { message: error.message }),
      });
      const answer = await handler.fetch(webRequest);
      const body = await answer.text();
      const answerHeaders = Object.fromEntries(answer.headers);
      response.writeHead(answer.status, {
        ...answerHeaders,
        ...harden,
        ...cors,
        // writeHead's own headers win over setHeader, so the combined value has to be set here or
        // the handler's `no-cache, no-transform` silently replaces the promised `no-store`.
        "cache-control": this.hardening.cacheControlFor(answerHeaders["cache-control"]),
      });
      response.end(body);
      log.debug("http request served", { status: answer.status, ms: Date.now() - started });
    } catch (error) {
      if (error instanceof PayloadTooLarge) {
        log.warn("inbound request too large", { limit: error.limit });
        if (!response.headersSent) {
          response.setHeader("connection", "close");
          send(response, 413, JSON.stringify({ error: error.message }));
          this.drainRemaining(request);
        }
        return;
      }
      log.error("http request failed", { message: (error as Error).message });
      if (!response.headersSent)
        send(response, 500, JSON.stringify({ error: (error as Error).message }));
      else response.end();
    }
  }
}

const defaultAuthenticator = new InboundAuthenticator();

/** Reads the credential from either accepted header form. */
export function bearerOf(request: Request): string | undefined {
  return InboundAuthenticator.bearerOf(request);
}

/**
 * Verifies one inbound request. Returns the caller's bearer token, which becomes the SAP
 * credential when forwarding is on, or a refusal.
 */
export async function authorizeInbound(
  request: Request,
  config: HostConfig,
  apiKey: string | undefined,
): Promise<InboundVerdict> {
  return defaultAuthenticator.authorize(request, config, apiKey);
}

/**
 * Refuses requests a browser should never have been able to send.
 *
 * Returns a refusal, or `undefined` when the request may proceed.
 */
export function transportGuard(
  request: IncomingMessage,
  config: HostConfig,
): TransportRefusal | undefined {
  return new InboundRequestGuard(config).check(request);
}

export async function serveHttp(options: HttpServeOptions): Promise<HttpServerHandle> {
  return new HttpListener(options).listen();
}
