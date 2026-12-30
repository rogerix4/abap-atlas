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
 */
import { createPublicKey, verify as verifySignature } from "node:crypto";

import { AtlasError } from "../kernel/errors.js";

interface Jwk {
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

const jwksCache = new Map<string, JwksCacheEntry>();

async function fetchJwks(url: string): Promise<Jwk[]> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { accept: "application/json" } });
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
  jwksCache.set(url, { keys, fetchedAt: Date.now() });
  return keys;
}

async function pickKey(
  url: string,
  kid: string | undefined,
  refresh: boolean,
): Promise<Jwk | undefined> {
  const cached = jwksCache.get(url);
  const fresh = cached && Date.now() - cached.fetchedAt < 600_000;
  let keys = fresh && !refresh ? cached!.keys : await fetchJwks(url);
  const match = (list: Jwk[]): Jwk | undefined =>
    kid ? list.find((candidate) => candidate.kid === kid) : list[0];
  let key = match(keys);
  if (!key && !refresh) {
    keys = await fetchJwks(url);
    key = match(keys);
  }
  return key;
}

function decodeSegment(segment: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as Record<string, unknown>;
}

interface JwtClaims {
  sub?: string;
  user_name?: string;
  email?: string;
  scope?: string | string[];
  exp?: number;
  iss?: string;
  aud?: string | string[];
  [key: string]: unknown;
}

interface JwtExpectations {
  jwksUrl: string;
  issuer?: string;
  audience?: string;
  requiredScopes?: string[];
}

/**
 * Verifies an RS256 JWT and returns its claims.
 *
 * Anything this function cannot prove is a refusal: an unverified token must never reach a SAP
 * system, because then that system would decide who the caller is, not this server.
 */
export async function verifyJwt(token: string, expectations: JwtExpectations): Promise<JwtClaims> {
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
  const key = await pickKey(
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

  const now = Math.floor(Date.now() / 1000);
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
