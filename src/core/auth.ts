/**
 * Access tokens for SAP, for both directions.
 *
 * Outbound: the OAuth2 client-credentials grant against any authorization server (XSUAA, IAS,
 * Microsoft Entra, Keycloak). The token is cached until shortly before it expires, and one
 * refresh is shared by every caller that arrives while it is in flight.
 *
 * Inbound: an RS256 JWT from that same issuer, verified against its JWKS. The signature, `exp`,
 * `iss`, `aud` and required scopes are checked here; the JWKS is cached and refetched once when
 * a token names a `kid` the cache has not seen, which is what a key rotation looks like.
 *
 * The cache and verifier are objects so callers can inject a fetcher or clock; the exported
 * `verifyJwt` function keeps using the shared default cache with unchanged behavior.
 */
import { createPublicKey, verify as verifySignature } from "node:crypto";

import { AtlasError } from "../kernel/errors.js";

export interface Jwk {
  kid?: string;
  kty?: string;
  n?: string;
  e?: string;
  x5c?: string[];
}

interface JwksCacheEntry {
  keys: Jwk[];
  fetchedAt: number;
}

export type JwksFetcher = (url: string, init: { headers: { accept: string } }) => Promise<Response>;

export interface JwksCacheOptions {
  /** Injectable fetch implementation; defaults to the global `fetch`. */
  fetch?: JwksFetcher;
  /** Injectable clock in milliseconds; defaults to `Date.now`. */
  clock?: () => number;
}

/**
 * Per-URL JWKS cache with the 10-minute freshness window and one unknown-kid refetch.
 *
 * Failed HTTP responses and unparseable bodies are not cached; a non-JSON body still throws the
 * raw `SyntaxError` from `Response.json()`.
 */
export class JwksCache {
  private readonly entries = new Map<string, JwksCacheEntry>();
  private readonly fetchImpl: JwksFetcher;
  private readonly clock: () => number;

  constructor(options: JwksCacheOptions = {}) {
    this.fetchImpl = options.fetch ?? ((url, init) => fetch(url, init));
    this.clock = options.clock ?? (() => Date.now());
  }

  /** The cache clock in milliseconds, so a verifier can share the injected clock. */
  nowMs(): number {
    return this.clock();
  }

  clear(): void {
    this.entries.clear();
  }

  async fetchJwks(url: string): Promise<Jwk[]> {
    let response: Response;
    try {
      response = await this.fetchImpl(url, { headers: { accept: "application/json" } });
    } catch (error) {
      throw new AtlasError(
        "E_AUTH",
        `the JWKS endpoint ${url} is unreachable: ${(error as Error).message}`,
        "Check that `server.auth.jwksUrl` is reachable from the server process and that the identity provider is up.",
      );
    }
    if (response.status >= 400) {
      throw new AtlasError(
        "E_AUTH",
        `the JWKS endpoint answered ${response.status}`,
        "Check server.auth.jwksUrl.",
      );
    }
    const parsed = (await response.json()) as { keys?: Jwk[] };
    const keys = parsed.keys ?? [];
    this.entries.set(url, { keys, fetchedAt: this.clock() });
    return keys;
  }

  async pickKey(url: string, kid: string | undefined, refresh: boolean): Promise<Jwk | undefined> {
    const cached = this.entries.get(url);
    const fresh = cached && this.clock() - cached.fetchedAt < 600_000;
    let keys = fresh && !refresh ? cached!.keys : await this.fetchJwks(url);
    const match = (list: Jwk[]): Jwk | undefined =>
      kid ? list.find((candidate) => candidate.kid === kid) : list[0];
    let key = match(keys);
    if (!key && !refresh) {
      keys = await this.fetchJwks(url);
      key = match(keys);
    }
    return key;
  }
}

export interface JwtClaims {
  sub?: string;
  user_name?: string;
  email?: string;
  scope?: string | string[];
  exp?: number;
  iss?: string;
  aud?: string | string[];
  [key: string]: unknown;
}

export interface JwtExpectations {
  jwksUrl: string;
  issuer?: string;
  audience?: string;
  requiredScopes?: string[];
}

export interface JwtVerifierOptions {
  /** Cache instance; defaults to a per-verifier cache unless no injection is requested. */
  cache?: JwksCache;
  /** Injectable fetch used when no cache is supplied. */
  fetch?: JwksFetcher;
  /** Injectable clock in milliseconds for cache freshness and token expiry. */
  clock?: () => number;
}

const defaultJwksCache = new JwksCache();

function decodeSegment(segment: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as Record<string, unknown>;
}

/**
 * Verifies an RS256 JWT against a JWKS cache and returns its claims.
 *
 * Anything this class cannot prove is a refusal: an unverified token must never reach a SAP
 * system, because then that system would decide who the caller is, not this server.
 */
export class JwtVerifier {
  private readonly cache: JwksCache;
  private readonly clock: () => number;

  constructor(options: JwtVerifierOptions = {}) {
    if (options.cache) {
      this.cache = options.cache;
    } else if (options.fetch || options.clock) {
      this.cache = new JwksCache({
        ...(options.fetch ? { fetch: options.fetch } : {}),
        ...(options.clock ? { clock: options.clock } : {}),
      });
    } else {
      this.cache = defaultJwksCache;
    }
    this.clock =
      options.clock ?? (options.cache ? () => options.cache!.nowMs() : () => this.cache.nowMs());
  }

  async verify(token: string, expectations: JwtExpectations): Promise<JwtClaims> {
    const parts = token.split(".");
    if (parts.length !== 3)
      throw new AtlasError(
        "E_AUTH",
        "the bearer token is not a JWT",
        "Send the identity provider's access token as `Authorization: Bearer <jwt>`.",
      );
    let header: Record<string, unknown>;
    let claims: JwtClaims;
    try {
      header = decodeSegment(parts[0]!);
      claims = decodeSegment(parts[1]!) as JwtClaims;
    } catch {
      throw new AtlasError(
        "E_AUTH",
        "the bearer token is not decodable as a JWT",
        "The token is malformed; request a fresh access token from the identity provider.",
      );
    }
    if (String(header["alg"] ?? "") !== "RS256") {
      throw new AtlasError(
        "E_AUTH",
        `the token is signed with ${String(header["alg"] ?? "no algorithm")}, only RS256 is accepted`,
        "Configure the identity provider to sign access tokens with RS256, or issue a token from a client that does.",
      );
    }
    const key = await this.cache.pickKey(
      expectations.jwksUrl,
      header["kid"] ? String(header["kid"]) : undefined,
      false,
    );
    if (!key)
      throw new AtlasError(
        "E_AUTH",
        "no key in the JWKS matches this token's kid",
        "The token was signed with a key the JWKS does not publish yet; wait for the provider to rotate its keys, and check that `jwksUrl` belongs to the same issuer.",
      );

    const publicKey = key.x5c?.[0]
      ? createPublicKey({ key: Buffer.from(key.x5c[0], "base64"), format: "der", type: "spki" })
      : createPublicKey({ key: { kty: key.kty ?? "RSA", n: key.n!, e: key.e! }, format: "jwk" });
    const valid = verifySignature(
      "RSA-SHA256",
      Buffer.from(`${parts[0]}.${parts[1]}`),
      publicKey,
      Buffer.from(parts[2]!, "base64url"),
    );
    if (!valid)
      throw new AtlasError(
        "E_AUTH",
        "the token signature does not verify",
        "The token is forged or signed with another key; request a fresh one from the identity provider.",
      );

    const now = Math.floor(this.clock() / 1000);
    if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp)) {
      throw new AtlasError(
        "E_AUTH",
        "the token carries no expiry",
        "Request an access token from the issuer; a token without `exp` cannot be shown to be current.",
      );
    }
    if (claims.exp + 30 < now) {
      throw new AtlasError(
        "E_AUTH",
        "the token has expired",
        "Request a fresh token from the issuer.",
      );
    }
    if (expectations.issuer && claims.iss !== expectations.issuer) {
      throw new AtlasError(
        "E_AUTH",
        `the token issuer "${claims.iss ?? ""}" is not "${expectations.issuer}"`,
        "Set `server.auth.issuer` to the `iss` the provider actually issues.",
      );
    }
    if (expectations.audience) {
      const audiences = Array.isArray(claims.aud) ? claims.aud : claims.aud ? [claims.aud] : [];
      if (!audiences.includes(expectations.audience)) {
        throw new AtlasError(
          "E_AUTH",
          `the token audience ${audiences.join(",") || "(none)"} does not include "${expectations.audience}"`,
          "Set `server.auth.audience` to the `aud` the provider puts in the token, or request a token for that audience.",
        );
      }
    }
    if (expectations.requiredScopes?.length) {
      const granted = new Set(
        (Array.isArray(claims.scope) ? claims.scope : String(claims.scope ?? "").split(" ")).filter(
          Boolean,
        ),
      );
      const missing = expectations.requiredScopes.filter((scope) => !granted.has(scope));
      if (missing.length > 0)
        throw new AtlasError(
          "E_AUTH",
          `the token is missing scope(s): ${missing.join(", ")}`,
          "Request a token carrying the scopes `server.auth.requiredScopes` names, or shorten that list.",
        );
    }
    return claims;
  }
}

const defaultVerifier = new JwtVerifier({ cache: defaultJwksCache });

/**
 * Verifies an RS256 JWT and returns its claims.
 *
 * Kept as a facade over the shared default verifier and cache for existing callers.
 */
export async function verifyJwt(token: string, expectations: JwtExpectations): Promise<JwtClaims> {
  return defaultVerifier.verify(token, expectations);
}
