import test from "node:test";
import assert from "node:assert/strict";

import { verifyJwt } from "../src/core/auth.js";
import { AtlasError } from "../src/kernel/errors.js";
import { startJwksServer } from "./helpers/jwks.js";
import { encodeJwt, generateRsaKey, publicJwk, signJwt } from "./helpers/jwt.js";

const keyA = generateRsaKey();
const keyB = generateRsaKey();
const nowSec = (): number => Math.floor(Date.now() / 1000);

async function expectAuthError(
  promise: Promise<unknown>,
  message: string,
  nextAction: string,
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AtlasError, `expected AtlasError, got ${String(caught)}`);
  assert.equal(caught.code, "E_AUTH");
  assert.equal(caught.message, message);
  assert.equal(caught.nextAction, nextAction);
}

const noJwtNext = "Send the identity provider's access token as `Authorization: Bearer <jwt>`.";
const undecodableNext =
  "The token is malformed; request a fresh access token from the identity provider.";
const algNext =
  "Configure the identity provider to sign access tokens with RS256, or issue a token from a client that does.";
const signatureNext =
  "The token is forged or signed with another key; request a fresh one from the identity provider.";
const unknownKidNext =
  "The token was signed with a key the JWKS does not publish yet; wait for the provider to rotate its keys, and check that `jwksUrl` belongs to the same issuer.";
const expiryNext =
  "Request an access token from the issuer; a token without `exp` cannot be shown to be current.";
const expiredNext = "Request a fresh token from the issuer.";
const issuerNext = "Set `server.auth.issuer` to the `iss` the provider actually issues.";
const audienceNext =
  "Set `server.auth.audience` to the `aud` the provider puts in the token, or request a token for that audience.";
const scopeNext =
  "Request a token carrying the scopes `server.auth.requiredScopes` names, or shorten that list.";

test("verifyJwt accepts a valid RS256 token for the matching kid", async (t) => {
  const server = await startJwksServer(() => ({
    body: { keys: [publicJwk(keyA, "kid-a"), publicJwk(keyB, "kid-b")] },
  }));
  t.after(() => server.close());
  const claims = {
    sub: "user-1",
    user_name: "ALICE",
    scope: "read write",
    exp: nowSec() + 3600,
    iss: "https://issuer.example",
    aud: ["aud-a", "aud-b"],
    custom: { nested: true },
  };
  const verified = await verifyJwt(signJwt(keyB, claims, { kid: "kid-b" }), {
    jwksUrl: server.url,
    issuer: "https://issuer.example",
    audience: "aud-a",
    requiredScopes: ["read", "write"],
  });
  assert.deepEqual(verified, claims);
  assert.equal(server.requests.length, 1);
  assert.equal(server.requests[0]!.method, "GET");
  assert.equal(server.requests[0]!.url, new URL(server.url).pathname);
  assert.equal(server.requests[0]!.headers.accept, "application/json");
});

test("verifyJwt refuses malformed tokens, non-RS256 algorithms and forged signatures", async (t) => {
  const unused = { jwksUrl: "http://127.0.0.1:1/unused" };
  await expectAuthError(verifyJwt("a.b", unused), "the bearer token is not a JWT", noJwtNext);
  await expectAuthError(
    verifyJwt("!!!.e30.c2ln", unused),
    "the bearer token is not decodable as a JWT",
    undecodableNext,
  );
  const claims = { sub: "x", exp: nowSec() + 600 };
  await expectAuthError(
    verifyJwt(encodeJwt({ alg: "none" }, claims, ""), unused),
    "the token is signed with none, only RS256 is accepted",
    algNext,
  );
  await expectAuthError(
    verifyJwt(encodeJwt({ alg: "HS256" }, claims, "c2ln"), unused),
    "the token is signed with HS256, only RS256 is accepted",
    algNext,
  );
  const server = await startJwksServer(() => ({ body: { keys: [publicJwk(keyA, "kid-a")] } }));
  t.after(() => server.close());
  await expectAuthError(
    verifyJwt(signJwt(keyB, claims, { kid: "kid-a" }), { jwksUrl: server.url }),
    "the token signature does not verify",
    signatureNext,
  );
});

test("verifyJwt requires a numeric exp and applies 30s expiry skew", async (t) => {
  const server = await startJwksServer(() => ({ body: { keys: [publicJwk(keyA, "kid-a")] } }));
  t.after(() => server.close());
  const expectations = { jwksUrl: server.url };
  for (const claims of [{ sub: "x" }, { sub: "x", exp: "9999999999" }, { sub: "x", exp: null }]) {
    await expectAuthError(
      verifyJwt(signJwt(keyA, claims, { kid: "kid-a" }), expectations),
      "the token carries no expiry",
      expiryNext,
    );
  }
  await expectAuthError(
    verifyJwt(signJwt(keyA, { sub: "x", exp: nowSec() - 60 }, { kid: "kid-a" }), expectations),
    "the token has expired",
    expiredNext,
  );
  const withinSkew = { sub: "skew", exp: nowSec() - 5 };
  assert.deepEqual(
    await verifyJwt(signJwt(keyA, withinSkew, { kid: "kid-a" }), expectations),
    withinSkew,
  );
});

test("verifyJwt checks issuer, audience and required scopes", async (t) => {
  const server = await startJwksServer(() => ({ body: { keys: [publicJwk(keyA, "kid-a")] } }));
  t.after(() => server.close());
  const sign = (claims: Record<string, unknown>): string =>
    signJwt(keyA, { exp: nowSec() + 600, ...claims }, { kid: "kid-a" });
  await expectAuthError(
    verifyJwt(sign({ iss: "iss-b" }), { jwksUrl: server.url, issuer: "iss-a" }),
    'the token issuer "iss-b" is not "iss-a"',
    issuerNext,
  );
  await expectAuthError(
    verifyJwt(sign({}), { jwksUrl: server.url, issuer: "iss-a" }),
    'the token issuer "" is not "iss-a"',
    issuerNext,
  );
  assert.equal(
    (await verifyJwt(sign({ iss: "iss-a" }), { jwksUrl: server.url, issuer: "iss-a" })).iss,
    "iss-a",
  );
  await expectAuthError(
    verifyJwt(sign({ aud: ["x", "y"] }), { jwksUrl: server.url, audience: "aud-a" }),
    'the token audience x,y does not include "aud-a"',
    audienceNext,
  );
  await expectAuthError(
    verifyJwt(sign({}), { jwksUrl: server.url, audience: "aud-a" }),
    'the token audience (none) does not include "aud-a"',
    audienceNext,
  );
  assert.equal(
    (await verifyJwt(sign({ aud: "aud-a" }), { jwksUrl: server.url, audience: "aud-a" })).aud,
    "aud-a",
  );
  await expectAuthError(
    verifyJwt(sign({ scope: "read" }), { jwksUrl: server.url, requiredScopes: ["read", "write"] }),
    "the token is missing scope(s): write",
    scopeNext,
  );
  await expectAuthError(
    verifyJwt(sign({}), { jwksUrl: server.url, requiredScopes: ["read", "write"] }),
    "the token is missing scope(s): read, write",
    scopeNext,
  );
  assert.deepEqual(
    (
      await verifyJwt(sign({ scope: "read  write extra" }), {
        jwksUrl: server.url,
        requiredScopes: ["read", "write"],
      })
    ).scope,
    "read  write extra",
  );
  assert.deepEqual(
    (
      await verifyJwt(sign({ scope: ["write", "read"] }), {
        jwksUrl: server.url,
        requiredScopes: ["read", "write"],
      })
    ).scope,
    ["write", "read"],
  );
});

test("verifyJwt caches JWKS per url and refetches once on an unknown kid", async (t) => {
  const server = await startJwksServer((count) => ({
    body: {
      keys:
        count === 1
          ? [publicJwk(keyA, "kid-a")]
          : [publicJwk(keyA, "kid-a"), publicJwk(keyB, "kid-b")],
    },
  }));
  t.after(() => server.close());
  const expectations = { jwksUrl: server.url };
  const tokenB = signJwt(keyB, { sub: "rotated", exp: nowSec() + 600 }, { kid: "kid-b" });
  const verified = await verifyJwt(tokenB, expectations);
  assert.equal(verified.sub, "rotated");
  assert.equal(server.requests.length, 2);
  assert.deepEqual(await verifyJwt(tokenB, expectations), verified);
  assert.equal(server.requests.length, 2);
  await expectAuthError(
    verifyJwt(signJwt(keyA, { sub: "x", exp: nowSec() + 600 }, { kid: "missing" }), expectations),
    "no key in the JWKS matches this token's kid",
    unknownKidNext,
  );
  assert.equal(server.requests.length, 3);
});

test("verifyJwt reports JWKS HTTP and network failures", async (t) => {
  const server = await startJwksServer(() => ({ status: 500, body: { error: "nope" } }));
  t.after(() => server.close());
  const token = signJwt(keyA, { sub: "x", exp: nowSec() + 600 }, { kid: "kid-a" });
  await expectAuthError(
    verifyJwt(token, { jwksUrl: server.url }),
    "the JWKS endpoint answered 500",
    "Check server.auth.jwksUrl.",
  );
  const dead = await startJwksServer(() => ({ body: { keys: [] } }));
  const deadUrl = dead.url;
  await dead.close();
  let caught: unknown;
  try {
    await verifyJwt(token, { jwksUrl: deadUrl });
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AtlasError);
  assert.equal(caught.code, "E_AUTH");
  assert.ok(
    caught.message.startsWith(`the JWKS endpoint ${deadUrl} is unreachable: `),
    caught.message,
  );
  assert.equal(
    caught.nextAction,
    "Check that `server.auth.jwksUrl` is reachable from the server process and that the identity provider is up.",
  );
});
