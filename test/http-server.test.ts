import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import type { IncomingHttpHeaders, IncomingMessage } from "node:http";

import {
  authorizeInbound,
  bearerOf,
  MAX_REQUEST_BYTES,
  serveHttp,
  transportGuard,
} from "../src/core/http-server.js";
import { createServer } from "../src/mcp/server.js";
import { setLogLevel } from "../src/kernel/log.js";
import { serverVersion } from "../src/kernel/version.js";
import type { HostConfig } from "../src/core/config.js";
import { makeHostConfig } from "./helpers/config.js";
import { makeFakeRust } from "./helpers/fake-rust.js";
import { requestHttp } from "./helpers/http.js";
import { startJwksServer } from "./helpers/jwks.js";
import { generateRsaKey, publicJwk, signJwt } from "./helpers/jwt.js";
import { captureStderrAsync } from "./helpers/temp.js";

setLogLevel("error");

const keyA = generateRsaKey();
type BuildFn = Parameters<typeof serveHttp>[0]["build"];

async function startServer(
  t: TestContext,
  config: HostConfig,
  build: BuildFn,
  apiKey?: string,
): Promise<{ port: number; origin: string }> {
  const handle = await serveHttp({ config, build, ...(apiKey === undefined ? {} : { apiKey }) });
  t.after(() => handle.close());
  return { port: handle.port, origin: `http://127.0.0.1:${handle.port}` };
}

function notCalledBuild(): BuildFn {
  return async () => {
    throw new Error("build should not be called");
  };
}

function assertHardening(headers: IncomingHttpHeaders, hsts = false): void {
  assert.equal(headers["x-content-type-options"], "nosniff");
  assert.equal(headers["x-frame-options"], "DENY");
  assert.equal(
    headers["content-security-policy"],
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  assert.equal(headers["referrer-policy"], "no-referrer");
  assert.equal(headers["cross-origin-resource-policy"], "same-origin");
  if (hsts)
    assert.equal(headers["strict-transport-security"], "max-age=31536000; includeSubDomains");
  else assert.equal(headers["strict-transport-security"], undefined);
}

function sseMessages(body: string): any[] {
  const messages: any[] = [];
  for (const block of body.split("\n\n")) {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data: "))
      .map((line) => line.slice(6))
      .join("\n");
    if (data.length > 0) messages.push(JSON.parse(data));
  }
  return messages;
}

function fakeIncoming(headers: Record<string, string | undefined>): IncomingMessage {
  return { headers } as unknown as IncomingMessage;
}

function postJson(port: number, headers: Record<string, string>, body: unknown) {
  return requestHttp(port, {
    method: "POST",
    path: "/mcp",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("bearerOf, authorizeInbound and transportGuard implement the inbound rules", async () => {
  const withHeaders = (headers: Record<string, string>): Request =>
    new Request("http://localhost/mcp", { headers });
  assert.equal(bearerOf(withHeaders({ authorization: "Bearer abc" })), "abc");
  assert.equal(bearerOf(withHeaders({ authorization: "bearer   abc  " })), "abc");
  assert.equal(bearerOf(withHeaders({ authorization: "Bearer " })), undefined);
  assert.equal(bearerOf(withHeaders({ "x-api-key": "  key  " })), "key");
  assert.equal(bearerOf(withHeaders({ authorization: "Basic abc", "x-api-key": "key" })), "key");
  const noneConfig = makeHostConfig({ auth: { mode: "none" } });
  assert.deepEqual(await authorizeInbound(withHeaders({}), noneConfig, undefined), { ok: true });
  assert.deepEqual(
    await authorizeInbound(withHeaders({ authorization: "Bearer tok" }), noneConfig, undefined),
    { ok: true, token: "tok" },
  );
  const apiConfig = makeHostConfig({
    auth: { mode: "apiKey", apiKey: "env:KEY" },
    forwardBearer: true,
  });
  assert.deepEqual(await authorizeInbound(withHeaders({}), apiConfig, "expected"), {
    ok: false,
    status: 401,
    message: "missing bearer token",
  });
  assert.deepEqual(
    await authorizeInbound(withHeaders({ authorization: "Bearer expected" }), apiConfig, undefined),
    { ok: false, status: 500, message: "server.auth.apiKey could not be resolved" },
  );
  assert.deepEqual(
    await authorizeInbound(withHeaders({ authorization: "Bearer wrong" }), apiConfig, "expected"),
    { ok: false, status: 403, message: "the API key does not match" },
  );
  assert.deepEqual(
    await authorizeInbound(
      withHeaders({ authorization: "Bearer expected" }),
      apiConfig,
      "expected",
    ),
    { ok: true },
  );
  const allowed = makeHostConfig({
    auth: { mode: "none" },
    cors: { allowedOrigins: ["https://app.example"] },
  });
  assert.equal(
    transportGuard(
      fakeIncoming({ host: "localhost:3000", origin: "https://app.example" }),
      allowed,
    ),
    undefined,
  );
  assert.deepEqual(transportGuard(fakeIncoming({ host: "evil.example:3000" }), allowed), {
    status: 400,
    body: {
      error: "invalid Host header: evil.example:3000; this listener only answers to localhost",
    },
  });
  assert.deepEqual(
    transportGuard(fakeIncoming({ host: "localhost", origin: "https://other.example" }), allowed),
    {
      status: 403,
      body: {
        error:
          "the origin https://other.example is not allowed; add it to server.cors.allowedOrigins",
      },
    },
  );
  const emptyCors = makeHostConfig({ auth: { mode: "none" }, cors: { allowedOrigins: [] } });
  assert.deepEqual(
    transportGuard(fakeIncoming({ host: "localhost", origin: "https://app.example" }), emptyCors),
    {
      status: 403,
      body: {
        error:
          "this endpoint does not accept browser requests; set server.cors.allowedOrigins to allow the origin https://app.example",
      },
    },
  );
  const wildcard = makeHostConfig({ auth: { mode: "none" }, cors: { allowedOrigins: ["*"] } });
  assert.equal(
    transportGuard(
      fakeIncoming({ host: "localhost", origin: "https://anything.example" }),
      wildcard,
    ),
    undefined,
  );
  const apiGuard = makeHostConfig({
    auth: { mode: "apiKey", apiKey: "env:KEY" },
    cors: { allowedOrigins: ["https://app.example"] },
  });
  assert.equal(transportGuard(fakeIncoming({ host: "evil.example" }), apiGuard), undefined);
  assert.equal(
    transportGuard(
      fakeIncoming({ host: "evil.example", origin: "https://denied.example" }),
      apiGuard,
    )?.status,
    403,
  );
});

test("serveHttp serves /health and OAuth metadata with hardening headers", async (t) => {
  const server = await startServer(
    t,
    makeHostConfig({
      systems: [
        { id: "dev", endpointUrl: "https://dev.example:44300/sap" },
        { id: "qas", endpointUrl: "https://qas.example:44300/sap" },
      ],
    }),
    notCalledBuild(),
  );
  for (const path of ["/health", "/healthz?probe=1"]) {
    const health = await requestHttp(server.port, { path });
    assert.equal(health.status, 200);
    assert.equal(health.body, '{"ok":true,"systems":2,"transport":"http"}');
    assert.equal(health.headers["content-type"], "application/json");
    assert.equal(health.headers["cache-control"], "no-store");
    assertHardening(health.headers);
  }
  assertHardening(
    (
      await requestHttp(server.port, {
        path: "/health",
        headers: { "x-forwarded-proto": "https, http" },
      })
    ).headers,
    true,
  );
  assertHardening(
    (await requestHttp(server.port, { path: "/health", headers: { "x-forwarded-proto": "http" } }))
      .headers,
    false,
  );
  const metadata = await requestHttp(server.port, {
    path: "/.well-known/oauth-protected-resource",
  });
  assert.equal(metadata.status, 200);
  assert.deepEqual(JSON.parse(metadata.body), {
    resource: `${server.origin}/mcp`,
    bearer_methods_supported: ["header"],
    resource_name: "abap-atlas",
    resource_documentation: "https://github.com/rogerix4/abap-atlas",
  });
  assert.equal(metadata.headers["cache-control"], "no-store");
  assertHardening(metadata.headers);

  const issuerServer = await startServer(
    t,
    makeHostConfig({
      auth: {
        mode: "jwt",
        jwksUrl: "https://id.example:8443/jwks?x=1",
        issuer: "https://issuer.example",
        requiredScopes: ["read", "write"],
      },
    }),
    notCalledBuild(),
  );
  const issuerMeta = JSON.parse(
    (await requestHttp(issuerServer.port, { path: "/.well-known/oauth-protected-resource" })).body,
  );
  assert.deepEqual(issuerMeta.authorization_servers, ["https://issuer.example"]);
  assert.deepEqual(issuerMeta.scopes_supported, ["read", "write"]);
  assert.equal(issuerMeta.resource, `${issuerServer.origin}/mcp`);

  const derivedServer = await startServer(
    t,
    makeHostConfig({ auth: { mode: "jwt", jwksUrl: "https://id.example:8443/jwks?x=1" } }),
    notCalledBuild(),
  );
  const derived = JSON.parse(
    (
      await requestHttp(derivedServer.port, {
        path: "/.well-known/oauth-protected-resource",
        headers: { "x-forwarded-proto": "https" },
      })
    ).body,
  );
  assert.deepEqual(derived.authorization_servers, ["https://id.example:8443"]);
  assert.equal("scopes_supported" in derived, false);
  assert.equal(derived.resource, `https://127.0.0.1:${derivedServer.port}/mcp`);

  const emptyScopesServer = await startServer(
    t,
    makeHostConfig({
      auth: { mode: "jwt", jwksUrl: "https://id.example/jwks", requiredScopes: [] },
    }),
    notCalledBuild(),
  );
  const emptyScopes = JSON.parse(
    (await requestHttp(emptyScopesServer.port, { path: "/.well-known/oauth-protected-resource" }))
      .body,
  );
  assert.equal("scopes_supported" in emptyScopes, false);
});

test("serveHttp enforces Host/Origin guards and CORS allowlist, preflight, wildcard and credentials", async (t) => {
  const server = await startServer(
    t,
    makeHostConfig({
      auth: { mode: "none" },
      cors: { allowedOrigins: ["https://app.example"], maxAgeSeconds: 120 },
    }),
    notCalledBuild(),
  );
  const badHost = await requestHttp(server.port, {
    path: "/health",
    headers: { Host: "evil.example:3000" },
  });
  assert.equal(badHost.status, 400);
  assert.deepEqual(JSON.parse(badHost.body), {
    error: "invalid Host header: evil.example:3000; this listener only answers to localhost",
  });
  assert.equal(badHost.headers["content-type"], "application/json");
  assert.equal(badHost.headers["cache-control"], "no-store");
  assertHardening(badHost.headers);
  const badOrigin = await requestHttp(server.port, {
    path: "/health",
    headers: { origin: "https://evil.example" },
  });
  assert.equal(badOrigin.status, 403);
  assert.deepEqual(JSON.parse(badOrigin.body), {
    error: "the origin https://evil.example is not allowed; add it to server.cors.allowedOrigins",
  });
  assert.equal(badOrigin.headers["vary"], "origin");
  assert.equal(badOrigin.headers["access-control-allow-origin"], undefined);
  const allowed = await requestHttp(server.port, {
    path: "/health",
    headers: { origin: "https://app.example" },
  });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers["access-control-allow-origin"], "https://app.example");
  assert.equal(allowed.headers["vary"], "origin");
  assert.equal(
    allowed.headers["access-control-expose-headers"],
    "mcp-session-id, mcp-protocol-version",
  );
  assert.equal(allowed.headers["access-control-allow-credentials"], undefined);
  const explicit = await requestHttp(server.port, {
    method: "OPTIONS",
    path: "/mcp",
    headers: {
      origin: "https://app.example",
      "access-control-request-method": "POST",
      "access-control-request-headers": "x-custom, authorization",
    },
  });
  assert.equal(explicit.status, 204);
  assert.equal(explicit.body, "");
  assert.equal(explicit.headers["access-control-allow-origin"], "https://app.example");
  assert.equal(explicit.headers["access-control-allow-methods"], "GET, POST, DELETE, OPTIONS");
  assert.equal(explicit.headers["access-control-allow-headers"], "x-custom, authorization");
  assert.equal(explicit.headers["access-control-max-age"], "120");
  assert.equal(explicit.headers["access-control-allow-credentials"], undefined);
  assertHardening(explicit.headers);
  const defaults = await requestHttp(server.port, {
    method: "OPTIONS",
    path: "/mcp",
    headers: { origin: "https://app.example", "access-control-request-method": "POST" },
  });
  assert.equal(defaults.status, 204);
  assert.equal(
    defaults.headers["access-control-allow-headers"],
    "authorization, content-type, mcp-session-id, mcp-protocol-version",
  );

  const empty = await startServer(t, makeHostConfig({ auth: { mode: "none" } }), notCalledBuild());
  const guarded = await requestHttp(empty.port, {
    method: "OPTIONS",
    path: "/mcp",
    headers: { origin: "https://app.example", "access-control-request-method": "POST" },
  });
  assert.equal(guarded.status, 403);
  assert.deepEqual(JSON.parse(guarded.body), {
    error:
      "this endpoint does not accept browser requests; set server.cors.allowedOrigins to allow the origin https://app.example",
  });
  const noOrigin = await requestHttp(empty.port, {
    method: "OPTIONS",
    path: "/mcp",
    headers: { "access-control-request-method": "POST" },
  });
  assert.equal(noOrigin.status, 403);
  assert.deepEqual(JSON.parse(noOrigin.body), {
    error: "this origin is not allowed; set server.cors.allowedOrigins",
  });
  assertHardening(noOrigin.headers);

  const credentials = await startServer(
    t,
    makeHostConfig({
      auth: { mode: "none" },
      cors: { allowedOrigins: ["https://app.example"], allowCredentials: true, maxAgeSeconds: 60 },
    }),
    notCalledBuild(),
  );
  const credentialsPreflight = await requestHttp(credentials.port, {
    method: "OPTIONS",
    path: "/mcp",
    headers: { origin: "https://app.example", "access-control-request-method": "POST" },
  });
  assert.equal(credentialsPreflight.status, 204);
  assert.equal(credentialsPreflight.headers["access-control-allow-origin"], "https://app.example");
  assert.equal(credentialsPreflight.headers["access-control-allow-credentials"], "true");
  const wildcard = await startServer(
    t,
    makeHostConfig({ auth: { mode: "none" }, cors: { allowedOrigins: ["*"] } }),
    notCalledBuild(),
  );
  const wildcardPreflight = await requestHttp(wildcard.port, {
    method: "OPTIONS",
    path: "/mcp",
    headers: { origin: "https://any.example", "access-control-request-method": "POST" },
  });
  assert.equal(wildcardPreflight.status, 204);
  assert.equal(wildcardPreflight.headers["access-control-allow-origin"], "*");
  assert.equal(
    (
      await requestHttp(wildcard.port, {
        path: "/health",
        headers: { origin: "https://any.example" },
      })
    ).headers["access-control-allow-origin"],
    "*",
  );
  const wildcardCredentials = await startServer(
    t,
    makeHostConfig({
      auth: { mode: "none" },
      cors: { allowedOrigins: ["*"], allowCredentials: true },
    }),
    notCalledBuild(),
  );
  const wcHealth = await requestHttp(wildcardCredentials.port, {
    path: "/health",
    headers: { origin: "https://any.example" },
  });
  assert.equal(wcHealth.headers["access-control-allow-origin"], "https://any.example");
  assert.equal(wcHealth.headers["access-control-allow-credentials"], "true");
});

test("serveHttp apiKey auth returns 401/403/500 with WWW-Authenticate and forwards success", async (t) => {
  const config = makeHostConfig({
    auth: { mode: "apiKey", apiKey: "env:KEY" },
    systems: [{ id: "dev", endpointUrl: "https://dev.example:44300/sap" }],
  });
  let builds = 0;
  const fake = makeFakeRust({
    tools: [{ name: "adt_help", description: "d", inputSchema: { type: "object" } }],
  });
  const server = await startServer(
    t,
    config,
    async () => {
      builds += 1;
      return createServer({ serverName: "abap-atlas", rust: fake.rust });
    },
    "s3cret",
  );
  const wwwAuthenticate = `Bearer realm="abap-atlas", resource_metadata="${server.origin}/.well-known/oauth-protected-resource"`;
  const missing = await postJson(
    server.port,
    {},
    { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  );
  assert.equal(missing.status, 401);
  assert.deepEqual(JSON.parse(missing.body), { error: "missing bearer token" });
  assert.equal(missing.headers["www-authenticate"], wwwAuthenticate);
  assert.equal(missing.headers["content-type"], "application/json");
  assert.equal(missing.headers["cache-control"], "no-store");
  assertHardening(missing.headers);
  const wrong = await postJson(
    server.port,
    { authorization: "Bearer nope" },
    { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  );
  assert.equal(wrong.status, 403);
  assert.deepEqual(JSON.parse(wrong.body), { error: "the API key does not match" });
  assert.equal(wrong.headers["www-authenticate"], wwwAuthenticate);
  assert.equal(builds, 0);
  const unresolvedServer = await startServer(
    t,
    makeHostConfig({ auth: { mode: "apiKey", apiKey: "env:KEY" } }),
    notCalledBuild(),
  );
  const unresolved = await requestHttp(unresolvedServer.port, {
    method: "POST",
    path: "/mcp",
    headers: { "content-type": "application/json", authorization: "Bearer something" },
    body: "{}",
  });
  assert.equal(unresolved.status, 500);
  assert.deepEqual(JSON.parse(unresolved.body), {
    error: "server.auth.apiKey could not be resolved",
  });
  assert.equal(
    unresolved.headers["www-authenticate"],
    `Bearer realm="abap-atlas", resource_metadata="${unresolvedServer.origin}/.well-known/oauth-protected-resource"`,
  );
  const ok = await postJson(
    server.port,
    { "x-api-key": "s3cret" },
    { jsonrpc: "2.0", id: 7, method: "tools/list", params: {} },
  );
  assert.equal(ok.status, 200);
  assert.equal(ok.headers["content-type"], "text/event-stream");
  assert.equal(ok.headers["cache-control"], "no-store, no-cache, no-transform");
  assert.equal(ok.headers["www-authenticate"], undefined);
  assertHardening(ok.headers);
  assert.deepEqual(sseMessages(ok.body), [
    {
      result: { tools: [{ name: "adt_help", description: "d", inputSchema: { type: "object" } }] },
      jsonrpc: "2.0",
      id: 7,
    },
  ]);
  assert.equal(builds, 1);
});

test("serveHttp jwt auth verifies locally and passes the bearer only when forwarding", async (t) => {
  const jwks = await startJwksServer(() => ({ body: { keys: [publicJwk(keyA, "kid-a")] } }));
  t.after(() => jwks.close());
  const token = signJwt(
    keyA,
    {
      sub: "user-1",
      exp: Math.floor(Date.now() / 1000) + 600,
      iss: "issuer",
      aud: "aud",
      scope: "read",
    },
    { kid: "kid-a" },
  );
  const auth = {
    mode: "jwt" as const,
    jwksUrl: jwks.url,
    issuer: "issuer",
    audience: "aud",
    requiredScopes: ["read"],
  };
  const buildBearers: Array<string | undefined> = [];
  const fake = makeFakeRust({ tools: [] });
  const server = await startServer(
    t,
    makeHostConfig({ auth, forwardBearer: false }),
    async (bearer) => {
      buildBearers.push(bearer);
      return createServer({ serverName: "abap-atlas", rust: fake.rust });
    },
  );
  const invalid = await postJson(
    server.port,
    { authorization: "Bearer not-a-jwt" },
    { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  );
  assert.equal(invalid.status, 401);
  assert.deepEqual(JSON.parse(invalid.body), { error: "the bearer token is not a JWT" });
  assert.equal(
    invalid.headers["www-authenticate"],
    `Bearer realm="abap-atlas", resource_metadata="${server.origin}/.well-known/oauth-protected-resource"`,
  );
  assert.equal(buildBearers.length, 0);
  const valid = await postJson(
    server.port,
    { authorization: `Bearer ${token}` },
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
  );
  assert.equal(valid.status, 200);
  assert.deepEqual(buildBearers, [undefined]);
  assert.deepEqual(sseMessages(valid.body), [{ result: { tools: [] }, jsonrpc: "2.0", id: 2 }]);
  const forwardingBearers: Array<string | undefined> = [];
  const forwardingServer = await startServer(
    t,
    makeHostConfig({ auth, forwardBearer: true }),
    async (bearer) => {
      forwardingBearers.push(bearer);
      return createServer({ serverName: "abap-atlas", rust: fake.rust });
    },
  );
  const forwarded = await postJson(
    forwardingServer.port,
    { authorization: `Bearer ${token}` },
    { jsonrpc: "2.0", id: 3, method: "tools/list", params: {} },
  );
  assert.equal(forwarded.status, 200);
  assert.deepEqual(forwardingBearers, [token]);
});

test("serveHttp forwards MCP requests and renders 400/405/415/500 JSON", async (t) => {
  const fake = makeFakeRust({
    tools: [{ name: "adt_help", description: "d", inputSchema: { type: "object" } }],
    callResult: { content: [{ type: "text", text: "ok" }], structuredContent: { ok: true } },
  });
  const server = await startServer(t, makeHostConfig(), async () =>
    createServer({ serverName: "abap-atlas", rust: fake.rust }),
  );
  const initialize = await postJson(
    server.port,
    {},
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "probe", version: "1.0" },
      },
    },
  );
  assert.equal(initialize.status, 200);
  assert.equal(initialize.headers["content-type"], "text/event-stream");
  assert.equal(initialize.headers["cache-control"], "no-store, no-cache, no-transform");
  assertHardening(initialize.headers);
  const initMessages = sseMessages(initialize.body);
  assert.equal(initMessages[0]?.id, 1);
  assert.deepEqual(initMessages[0]?.result.capabilities, {
    logging: {},
    tools: { listChanged: false },
    resources: { listChanged: false },
    prompts: { listChanged: false },
  });
  assert.deepEqual(initMessages[0]?.result.serverInfo, {
    name: "abap-atlas",
    version: serverVersion(),
  });
  assert.equal(initMessages[0]?.result.instructions, "Use adt_help first.");
  const listed = await postJson(
    server.port,
    {},
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
  );
  assert.equal(listed.status, 200);
  assert.deepEqual(sseMessages(listed.body), [
    {
      result: { tools: [{ name: "adt_help", description: "d", inputSchema: { type: "object" } }] },
      jsonrpc: "2.0",
      id: 2,
    },
  ]);
  const called = await postJson(
    server.port,
    {},
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "adt_help", arguments: { a: 1 } },
    },
  );
  assert.equal(called.status, 200);
  assert.deepEqual(sseMessages(called.body), [
    {
      result: { content: [{ type: "text", text: "ok" }], structuredContent: { ok: true } },
      jsonrpc: "2.0",
      id: 3,
    },
  ]);
  assert.deepEqual(
    fake.calls.filter((call) => call.method === "callTool"),
    [{ method: "callTool", args: ["adt_help", { a: 1 }] }],
  );
  const getMcp = await requestHttp(server.port, { path: "/mcp" });
  assert.equal(getMcp.status, 405);
  assert.equal(getMcp.headers["allow"], "POST");
  assert.equal(getMcp.headers["cache-control"], "no-store, no-cache, no-transform");
  assert.deepEqual(JSON.parse(getMcp.body), {
    jsonrpc: "2.0",
    error: { code: -32000, message: "Method not allowed." },
    id: null,
  });
  const textPlain = await captureStderrAsync(() =>
    requestHttp(server.port, {
      method: "POST",
      path: "/mcp",
      headers: { "content-type": "text/plain" },
      body: "{}",
    }),
  );
  assert.equal(textPlain.result.status, 415);
  assert.deepEqual(JSON.parse(textPlain.result.body), {
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: "Unsupported Media Type: Content-Type must be application/json",
    },
    id: null,
  });
  assert.ok(
    textPlain.output.includes(
      'abap-atlas error: mcp handler error {"level":"error","message":"Unsupported Media Type: Content-Type must be application/json"}',
    ),
    textPlain.output,
  );
  const badJson = await postJson(server.port, {}, "{not json");
  assert.equal(badJson.status, 400);
  assert.deepEqual(JSON.parse(badJson.body), {
    jsonrpc: "2.0",
    error: { code: -32700, message: "Parse error: Invalid JSON" },
    id: null,
  });
  const failing = await startServer(t, makeHostConfig(), async () => {
    throw new Error("boom-build");
  });
  const failed = await captureStderrAsync(() =>
    postJson(failing.port, {}, { jsonrpc: "2.0", id: 9, method: "tools/list", params: {} }),
  );
  assert.equal(failed.result.status, 500);
  assert.deepEqual(JSON.parse(failed.result.body), {
    jsonrpc: "2.0",
    error: { code: -32603, message: "Internal server error" },
    id: 9,
  });
  assert.equal(failed.result.headers["content-type"], "application/json");
  assert.equal(failed.result.headers["cache-control"], "no-store, no-cache, no-transform");
  assertHardening(failed.result.headers);
  assert.ok(
    failed.output.includes(
      'abap-atlas error: mcp handler error {"level":"error","message":"boom-build"}',
    ),
    failed.output,
  );
});

test("serveHttp refuses a declared body over MAX_REQUEST_BYTES with 413 JSON", async (t) => {
  assert.equal(MAX_REQUEST_BYTES, 16 * 1024 * 1024);
  const server = await startServer(t, makeHostConfig(), notCalledBuild());
  const response = await requestHttp(server.port, {
    method: "POST",
    path: "/mcp",
    headers: {
      "content-type": "application/json",
      "content-length": String(MAX_REQUEST_BYTES + 1),
    },
  });
  assert.equal(response.status, 413);
  assert.equal(response.headers["content-type"], "application/json");
  assert.equal(response.headers["cache-control"], "no-store");
  assert.equal(response.headers["connection"], "close");
  assertHardening(response.headers);
  assert.deepEqual(JSON.parse(response.body), {
    error: `request body exceeds ${MAX_REQUEST_BYTES} bytes`,
  });
});
