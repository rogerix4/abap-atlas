import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  ConfigLoader,
  HostConfig,
  loadConfig,
  primarySystemId,
  resolveInboundApiKey,
  stripJsonc,
} from "../src/core/config.js";
import { AtlasError } from "../src/kernel/errors.js";
import { makeHostConfig } from "./helpers/config.js";
import { removeTemp, tempDir, withEnv } from "./helpers/temp.js";

let dir = "";
let fileCounter = 0;
before(() => {
  dir = tempDir("atlas-config");
});
after(() => {
  removeTemp(dir);
});

function writeConfig(data: unknown): string {
  fileCounter += 1;
  const path = join(dir, `config-${fileCounter}.jsonc`);
  writeFileSync(path, typeof data === "string" ? data : JSON.stringify(data, null, 2));
  return path;
}

function loadData(data: unknown): ReturnType<typeof loadConfig> {
  return loadConfig(writeConfig(data));
}

function baseConfig(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    systems: [
      {
        id: "dev",
        mode: "dev",
        endpoint: { url: "https://dev.example:44300/sap/bc/adt/" },
        auth: { type: "basic" },
      },
    ],
    ...extra,
  };
}

interface ExpectedError {
  code?: string;
  message?: string;
  prefix?: string;
  nextAction?: string;
  details?: unknown;
  hasDetails?: boolean;
}

function expectAtlasError(fn: () => unknown, expected: ExpectedError): AtlasError {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AtlasError, `expected AtlasError, got ${String(caught)}`);
  if (expected.code !== undefined) assert.equal(caught.code, expected.code);
  if (expected.message !== undefined) assert.equal(caught.message, expected.message);
  if (expected.prefix !== undefined)
    assert.ok(caught.message.startsWith(expected.prefix), caught.message);
  if (expected.nextAction !== undefined) assert.equal(caught.nextAction, expected.nextAction);
  if (expected.hasDetails === false) assert.equal(caught.details, undefined);
  if ("details" in expected) assert.deepEqual(caught.details, expected.details);
  return caught;
}

async function expectRejection(promise: Promise<unknown>, expected: ExpectedError): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AtlasError, `expected AtlasError, got ${String(caught)}`);
  assert.equal(caught.code, expected.code);
  if (expected.message !== undefined) assert.equal(caught.message, expected.message);
  if (expected.nextAction !== undefined) assert.equal(caught.nextAction, expected.nextAction);
}

test("stripJsonc removes comments and trailing commas without touching strings", () => {
  const input = [
    "{",
    "  // line comment",
    '  "url": "http://example.test/a // not a comment /* neither */",',
    '  "quoted": "a \\" // still in string",',
    '  "block": "/* keep */",',
    '  "commas": "a,}",',
    "  /* block comment",
    "     over lines */",
    '  "list": [1, 2, 3,],',
    '  "obj": { "a": 1, },',
    "}",
  ].join("\n");
  const stripped = stripJsonc(input);
  assert.deepEqual(JSON.parse(stripped), {
    url: "http://example.test/a // not a comment /* neither */",
    quoted: 'a " // still in string',
    block: "/* keep */",
    commas: "a,}",
    list: [1, 2, 3],
    obj: { a: 1 },
  });
  assert.ok(stripped.includes('"a,}"'));
  assert.ok(!stripped.includes("line comment") && !stripped.includes("block comment"));
  assert.equal(stripJsonc("// only a comment"), "");
  assert.equal(stripJsonc('{"a":1}/* trailing block'), '{"a":1}');
  assert.equal(stripJsonc('{"a": "x,}"}'), '{"a": "x,}"}');
});

test("findConfigPath resolves explicit paths, candidates, home fallback and refusal", () => {
  const work = tempDir("atlas-config-work");
  const home = tempDir("atlas-config-home");
  try {
    const loader = (env: NodeJS.ProcessEnv = {}): ConfigLoader =>
      new ConfigLoader({ cwd: () => work, homeDir: () => home, env });
    assert.equal(loader().findConfigPath("rel.json"), join(work, "rel.json"));
    assert.equal(loader().findConfigPath(join(work, "abs.json")), join(work, "abs.json"));
    assert.equal(loader().findConfigPath("~/c.json"), join(home, "c.json"));
    assert.equal(
      loader({ ABAP_ATLAS_CONFIG: "~/env.json" }).findConfigPath(),
      join(home, "env.json"),
    );
    assert.equal(loader({ ABAP_ATLAS_CONFIG: "relative.json" }).findConfigPath(), "relative.json");
    const homeConfig = join(home, ".abap-atlas", "config.jsonc");
    expectAtlasError(() => loader().findConfigPath(), {
      code: "E_INVALID_ARGUMENT",
      message: `No configuration file found. Looked for abap-atlas.config.jsonc, abap-atlas.config.json in ${work}, then ${homeConfig}.`,
      nextAction:
        "Create abap-atlas.config.jsonc, or pass --config <path>, or set ABAP_ATLAS_CONFIG.",
    });
    const jsonPath = join(work, "abap-atlas.config.json");
    writeFileSync(jsonPath, "{}");
    assert.equal(loader().findConfigPath(), jsonPath);
    const jsoncPath = join(work, "abap-atlas.config.jsonc");
    writeFileSync(jsoncPath, "{}");
    assert.equal(loader().findConfigPath(), jsoncPath);
    rmSync(jsonPath);
    rmSync(jsoncPath);
    mkdirSync(join(home, ".abap-atlas"), { recursive: true });
    writeFileSync(homeConfig, "{}");
    assert.equal(loader().findConfigPath(), homeConfig);
  } finally {
    removeTemp(work, home);
  }
});

test("loadConfig loads JSONC and returns defaults", () => {
  const path = writeConfig(
    [
      "{",
      "  // a comment",
      '  "systems": [',
      '    { "id": "dev", "mode": "dev", "endpoint": { "url": "https://dev.example:44300/sap/bc/adt/" }, "auth": { "type": "basic" }, },',
      "  ],",
      "}",
    ].join("\n"),
  );
  const loaded = new ConfigLoader({ env: {} }).load(path);
  assert.equal(loaded.path, path);
  assert.equal(loadConfig(path).path, path);
  assert.deepEqual(loaded.warnings, []);
  assert.equal(loaded.config.systems.length, 1);
  assert.equal(loaded.config.systems[0]!.id, "dev");
  assert.equal(loaded.config.systems[0]!.mode, "dev");
  assert.equal(loaded.config.systems[0]!.endpointUrl, "https://dev.example:44300/sap/bc/adt");
  assert.deepEqual(loaded.config.systems[0]!.auth, { type: "basic" });
  assert.deepEqual([...loaded.config.allowedOrigins], ["https://dev.example:44300"]);
  assert.equal(loaded.config.originSystems.get("https://dev.example:44300"), "dev");
  assert.deepEqual(loaded.config.startSystems, []);
  assert.deepEqual(loaded.config.server, {
    name: "abap-atlas",
    logLevel: "info",
    transport: "stdio",
    host: "127.0.0.1",
    port: 3000,
    auth: { mode: "none" },
    forwardBearer: false,
    cors: { allowedOrigins: [], allowCredentials: false, maxAgeSeconds: 600 },
    output: { format: "json" },
  });
});

test("loadConfig refuses unreadable, invalid JSON, non-object and missing systems/endpoint", () => {
  const missing = join(dir, "missing.jsonc");
  expectAtlasError(() => loadConfig(missing), {
    code: "E_INVALID_ARGUMENT",
    message: `cannot read configuration ${missing}`,
    nextAction:
      "Check the path and its permissions; `abap-atlas.config.example.jsonc` shows the shape that file must have.",
  });
  const badPath = writeConfig("{ oops");
  expectAtlasError(() => loadConfig(badPath), {
    code: "E_INVALID_ARGUMENT",
    prefix: `configuration ${badPath} is not valid JSON: `,
    nextAction:
      "JSONC allows comments and trailing commas but not single quotes; fix the syntax where the parser said it failed.",
  });
  for (const text of ["[]", "null", '"text"', "42"]) {
    expectAtlasError(() => loadConfig(writeConfig(text)), {
      code: "E_INVALID_ARGUMENT",
      message: "configuration must be a JSON object",
      nextAction: "Copy `abap-atlas.config.example.jsonc` as a starting point.",
    });
  }
  for (const data of [{}, { systems: [] }, { systems: {} }]) {
    expectAtlasError(() => loadData(data), {
      code: "E_INVALID_ARGUMENT",
      message: "configuration has no systems[]",
      nextAction: "Add at least one system entry.",
    });
  }
  expectAtlasError(() => loadData({ systems: [{}] }), {
    code: "E_INVALID_ARGUMENT",
    message: "systems[0] has no id",
    nextAction: "Give every entry of `systems` an `id` - it is the value tools take as `system`.",
  });
  expectAtlasError(() => loadData({ systems: [{ id: "a" }] }), {
    code: "E_INVALID_ARGUMENT",
    message: 'system "a" has no endpoint.url',
    nextAction: "Add `endpoint.url` with scheme, host, port and base path.",
  });
});

test("loadConfig validates endpoints, strips trailing slashes and labels shared origins", () => {
  const loadWith = (systems: unknown[]) => loadData({ systems });
  expectAtlasError(() => loadWith([{ id: "a", endpoint: { url: "not a url" } }]), {
    code: "E_INVALID_ARGUMENT",
    message: 'system "a" endpoint.url is not a valid URL: <endpoint>',
    nextAction: "Write a full http:// or https:// URL.",
  });
  expectAtlasError(() => loadWith([{ id: "a", endpoint: { url: "ftp://example.test:2121/x" } }]), {
    code: "E_INVALID_ARGUMENT",
    message: 'system "a" endpoint.url is not an http or https URL: ftp://<host>:2121',
    nextAction: "Write a full http:// or https:// URL.",
  });
  expectAtlasError(() => loadWith([{ id: "a", endpoint: { url: "host.example:44300" } }]), {
    code: "E_INVALID_ARGUMENT",
    message: 'system "a" endpoint.url is not an http or https URL: <endpoint>',
  });
  const loaded = loadWith([
    { id: "a", endpoint: { url: "https://EXAMPLE.test:44300/sap/bc/adt///" } },
    { id: "b", endpoint: { url: "https://example.test:44300/sap2" }, auth: { type: "basic" } },
    {
      id: "c",
      endpoint: { url: "https://c.example:44300/sap" },
      auth: { type: "oauth2", tokenUrl: "https://id.example/token" },
    },
  ]);
  assert.equal(loaded.config.systems[0]!.endpointUrl, "https://EXAMPLE.test:44300/sap/bc/adt");
  assert.equal(loaded.config.systems[0]!.mode, "prd");
  assert.deepEqual(loaded.config.systems[1]!.auth, { type: "basic" });
  assert.deepEqual([...loaded.config.allowedOrigins].sort(), [
    "https://c.example:44300",
    "https://example.test:44300",
    "https://id.example",
  ]);
  assert.equal(loaded.config.originSystems.get("https://example.test:44300"), "a, b");
  assert.equal(loaded.config.originSystems.get("https://c.example:44300"), "c");
  assert.equal(loaded.config.originSystems.get("https://id.example"), "c");
});

test("parseAuth accepts auth forms and refuses retired keys, missing tokenUrl and unknown types", () => {
  const authOf = (auth?: unknown) =>
    loadData({
      systems: [
        {
          id: "a",
          endpoint: { url: "https://a.example:1" },
          ...(auth === undefined ? {} : { auth }),
        },
      ],
    }).config.systems[0]!.auth;
  assert.deepEqual(authOf(), { type: "basic" });
  assert.deepEqual(authOf({ type: "BASIC" }), { type: "basic" });
  assert.deepEqual(authOf({ type: "interactive" }), { type: "basic" });
  assert.deepEqual(authOf({ type: "oauth2", tokenUrl: "https://id.example/token", scope: "api" }), {
    type: "oauth2",
    tokenUrl: "https://id.example/token",
    scope: "api",
  });
  assert.deepEqual(authOf({ type: "bearer", token: "dropped", forwarded: true }), {
    type: "bearer",
  });
  const authData = (auth: unknown): Record<string, unknown> => ({
    systems: [{ id: "a", endpoint: { url: "https://a.example:1" }, auth }],
  });
  for (const retired of ["secret", "username", "password"]) {
    expectAtlasError(() => loadData(authData({ type: "basic", [retired]: "value" })), {
      code: "E_INVALID_ARGUMENT",
      message: `system "a": auth.${retired} is not a configuration key`,
      nextAction:
        'Credentials are managed by this server. Write `auth` as `{ "type": "basic" }` and call `adt_auth_login` once; the entry is created, named and replaced here.',
      details: { system: "a", field: `auth.${retired}` },
    });
  }
  assert.deepEqual(loadData(authData({ type: "basic", secret: null })).config.systems[0]!.auth, {
    type: "basic",
  });
  expectAtlasError(() => loadData(authData({ type: "oauth2" })), {
    code: "E_INVALID_ARGUMENT",
    message: 'system "a" uses auth.type=oauth2 but is missing tokenUrl',
    nextAction:
      'Write the token endpoint, e.g. `"tokenUrl": "https://issuer.example/oauth/token"`. The client id and secret are typed into the sign-in form.',
    details: { system: "a", field: "auth.tokenUrl" },
  });
  expectAtlasError(
    () =>
      loadData(
        authData({ type: "oauth2", tokenUrl: "https://id.example/token", clientSecret: "value" }),
      ),
    {
      code: "E_INVALID_ARGUMENT",
      message: 'system "a": auth.clientSecret is not a configuration key',
      nextAction:
        "The client id and client secret are entered in the sign-in form and stored in this machine's credential store; the file carries the endpoint and the scope only.",
      details: { system: "a", field: "auth.clientSecret" },
    },
  );
  expectAtlasError(() => loadData(authData({ type: "kerberos" })), {
    code: "E_INVALID_ARGUMENT",
    message: 'system "a" has auth.type="kerberos", which is not basic, oauth2 or bearer',
    nextAction:
      "Set `auth.type` to one of `basic`, `oauth2` or `bearer` - see docs/CONFIGURATION.md for the shape of each.",
    details: { system: "a", field: "auth.type" },
  });
});

test("parseServer applies defaults, transport and loopback-only auth none", () => {
  const serverOf = (server?: Record<string, unknown>) =>
    new ConfigLoader({ env: {} }).load(
      writeConfig(baseConfig(server === undefined ? {} : { server })),
    ).config.server;
  assert.deepEqual(serverOf(), {
    name: "abap-atlas",
    logLevel: "info",
    transport: "stdio",
    host: "127.0.0.1",
    port: 3000,
    auth: { mode: "none" },
    forwardBearer: false,
    cors: { allowedOrigins: [], allowCredentials: false, maxAgeSeconds: 600 },
    output: { format: "json" },
  });
  assert.equal(
    new ConfigLoader({ env: { ABAP_ATLAS_LOG: "debug" } }).load(writeConfig(baseConfig())).config
      .server.logLevel,
    "debug",
  );
  const custom = serverOf({
    logLevel: "warn",
    transport: "HTTP",
    name: "custom",
    port: "8080",
    forwardBearer: true,
  });
  assert.equal(custom.transport, "http");
  assert.equal(custom.logLevel, "warn");
  assert.equal(custom.name, "custom");
  assert.equal(custom.port, 8080);
  assert.equal(custom.forwardBearer, true);
  assert.equal(serverOf({ transport: "sse" }).transport, "stdio");
  for (const host of ["0.0.0.0", "example.test", "::", "fe80::1"]) {
    expectAtlasError(() => serverOf({ transport: "http", host, auth: { mode: "none" } }), {
      code: "E_INVALID_ARGUMENT",
      message: `server.transport=http with server.auth.mode=none is only allowed on a loopback listener, and server.host is "${host}"`,
      nextAction: "Set server.auth to apiKey or jwt, or bind server.host to 127.0.0.1 / ::1.",
      details: { host },
    });
  }
  for (const host of ["localhost", "127.0.0.1", "127.0.0.2", "::1", "[::1]"]) {
    assert.equal(serverOf({ transport: "http", host }).host, host);
  }
  assert.equal(
    serverOf({ transport: "http", host: "0.0.0.0", auth: { mode: "apiKey", apiKey: "env:KEY" } })
      .host,
    "0.0.0.0",
  );
  assert.equal(serverOf({ transport: "stdio", host: "0.0.0.0" }).host, "0.0.0.0");
});

test("parseServer validates auth modes, CORS and output format with exact messages", () => {
  const serverOf = (server: Record<string, unknown>) =>
    new ConfigLoader({ env: {} }).load(writeConfig(baseConfig({ server }))).config.server;
  assert.deepEqual(serverOf({ auth: { mode: "NONE" } }).auth, { mode: "none" });
  expectAtlasError(() => serverOf({ auth: { mode: "apiKey" } }), {
    code: "E_INVALID_ARGUMENT",
    message: "server.auth.mode=apiKey needs apiKey",
    nextAction: "Add `server.apiKey`, or choose a different `server.auth.mode`.",
    hasDetails: false,
  });
  const apiKeyProblem = (apiKey: unknown, problem: string): void => {
    expectAtlasError(() => serverOf({ auth: { mode: "ApiKey", apiKey } }), {
      code: "E_INVALID_ARGUMENT",
      message: `server.auth.apiKey: ${problem}`,
      nextAction: "Give a reference, never the secret itself: env:NAME or file:path.",
      details: { field: "server.auth.apiKey" },
    });
  };
  apiKeyProblem(
    "plain-secret",
    "the inbound shared secret must be a credential reference (env:NAME or file:path), not a literal",
  );
  apiKeyProblem("env:", "the inbound shared secret has an empty reference target");
  apiKeyProblem(
    "VAULT:x",
    'the inbound shared secret uses the unsupported scheme "VAULT"; use env: or file:',
  );
  for (const apiKey of ["env:NAME", "file:path", "ENV:NAME"]) {
    assert.deepEqual(serverOf({ auth: { mode: "apiKey", apiKey } }).auth, {
      mode: "apiKey",
      apiKey,
    });
  }
  expectAtlasError(() => serverOf({ auth: { mode: "jwt" } }), {
    code: "E_INVALID_ARGUMENT",
    message: "server.auth.mode=jwt needs jwksUrl",
    nextAction:
      "Use the JWKS URI of the issuer, e.g. https://<subdomain>.authentication.<region>.hana.ondemand.com/token_keys for XSUAA.",
    hasDetails: false,
  });
  assert.deepEqual(
    serverOf({
      auth: {
        mode: "jwt",
        jwksUrl: "https://id/jwks",
        issuer: "iss",
        audience: "aud",
        requiredScopes: [1, "scope"],
      },
    }).auth,
    {
      mode: "jwt",
      jwksUrl: "https://id/jwks",
      issuer: "iss",
      audience: "aud",
      requiredScopes: ["1", "scope"],
    },
  );
  expectAtlasError(() => serverOf({ auth: { mode: "oauth" } }), {
    code: "E_INVALID_ARGUMENT",
    message: 'server.auth.mode="oauth" is not none, apiKey or jwt',
    nextAction:
      "Set `server.auth.mode` to `none` (loopback only), `apiKey` or `jwt` - see docs/CONFIGURATION.md section 9.",
    details: { field: "server.auth.mode" },
  });
  assert.deepEqual(
    serverOf({
      cors: {
        allowedOrigins: [" https://app.example ", "", 5],
        allowCredentials: false,
        maxAgeSeconds: 120,
      },
    }).cors,
    {
      allowedOrigins: ["https://app.example", "5"],
      allowCredentials: false,
      maxAgeSeconds: 120,
    },
  );
  assert.deepEqual(serverOf({ cors: { allowedOrigins: "https://app.example" } }).cors, {
    allowedOrigins: [],
    allowCredentials: false,
    maxAgeSeconds: 600,
  });
  assert.deepEqual(serverOf({ cors: { allowedOrigins: ["*"] } }).cors, {
    allowedOrigins: ["*"],
    allowCredentials: false,
    maxAgeSeconds: 600,
  });
  let caught: unknown;
  try {
    serverOf({ cors: { allowedOrigins: ["*"], allowCredentials: true } });
  } catch (error) {
    caught = error;
  }
  assert.equal(caught instanceof AtlasError, false);
  assert.equal(
    (caught as Error).message,
    'server.cors: allowCredentials cannot be combined with the origin "*" - name the origins instead',
  );
  assert.deepEqual(serverOf({ output: { format: "MD" } }).output, { format: "md" });
  assert.deepEqual(serverOf({ output: {} }).output, { format: "json" });
  expectAtlasError(() => serverOf({ output: { format: "yaml" } }), {
    code: "E_INVALID_ARGUMENT",
    message: 'server.output.format must be "md" or "json", got "yaml"',
    nextAction: 'Use "md" for compact readable text, or "json" for the structured document.',
    details: { format: "yaml" },
  });
});

test("startSystems dedupes, trims, warns on unknown ids and selects the primary system", () => {
  const systems = [
    { id: "dev", endpoint: { url: "https://dev.example:1" }, auth: { type: "basic" } },
    { id: "qas", endpoint: { url: "https://qas.example:1" }, auth: { type: "basic" } },
  ];
  const loaded = loadData({ systems, startSystems: [" ghost ", "dev", "dev", "qas", "ghost"] });
  assert.deepEqual(loaded.config.startSystems, ["ghost", "dev", "qas"]);
  assert.deepEqual(loaded.warnings, [
    "ghost is listed in startSystems but is not a configured system; it is not started.",
  ]);
  assert.deepEqual(loadData({ systems }).config.startSystems, []);
  expectAtlasError(() => loadData({ systems, startSystems: "dev" }), {
    code: "E_INVALID_ARGUMENT",
    message: 'startSystems must be an array of system ids, got "dev"',
    nextAction: 'Write it as "startSystems": ["s4-dev"], or [] to start every configured system.',
    hasDetails: false,
  });
  for (const [entry, rendered] of [
    [1, "1"],
    ["", '""'],
    [null, "null"],
  ] as const) {
    expectAtlasError(() => loadData({ systems, startSystems: [entry] }), {
      code: "E_INVALID_ARGUMENT",
      message: `startSystems lists ${rendered}, which is not a system id`,
      nextAction: 'Every entry names a `systems[].id`, e.g. "startSystems": ["s4-dev", "s4-qas"].',
    });
  }
  const model = (startSystems: string[]) =>
    new HostConfig(
      makeHostConfig({
        systems: [
          { id: "dev", endpointUrl: "https://dev.example:1" },
          { id: "qas", endpointUrl: "https://qas.example:1" },
        ],
        startSystems,
      }),
    );
  assert.equal(primarySystemId(model([])), "dev");
  assert.equal(primarySystemId(model(["qas", "dev"])), "qas");
  assert.equal(primarySystemId(model(["ghost", "qas"])), "qas");
  assert.equal(primarySystemId(model(["ghost"])), "dev");
  assert.equal(model(["qas"]).servedSystemCount(), 1);
  assert.equal(model(["qas"]).configuredSystemCount(), 2);
});

test("resolveInboundApiKey resolves env and file references and reports bad ones", async () => {
  assert.equal(await resolveInboundApiKey(makeHostConfig({ auth: { mode: "none" } })), undefined);
  assert.equal(
    await resolveInboundApiKey(
      makeHostConfig({ auth: { mode: "jwt", jwksUrl: "https://id/jwks" } }),
    ),
    undefined,
  );
  const envConfig = makeHostConfig({ auth: { mode: "apiKey", apiKey: "env:ATLAS_TEST_KEY" } });
  await withEnv({ ATLAS_TEST_KEY: "resolved-value" }, async () => {
    assert.equal(await resolveInboundApiKey(envConfig), "resolved-value");
  });
  await withEnv({ ATLAS_TEST_KEY: undefined }, async () => {
    await expectRejection(resolveInboundApiKey(envConfig), {
      code: "E_AUTH",
      message: 'environment variable "ATLAS_TEST_KEY" is not set',
      nextAction: "Set ATLAS_TEST_KEY, or switch the reference to file:.",
    });
  });
  const secrets = tempDir("atlas-secrets");
  try {
    const secretPath = join(secrets, "secret.txt");
    writeFileSync(secretPath, "secret-line\r\nsecond-line\n");
    const fileConfig = makeHostConfig({ auth: { mode: "apiKey", apiKey: `file:${secretPath}` } });
    assert.equal(await resolveInboundApiKey(fileConfig), "secret-line");
    writeFileSync(secretPath, "   spaced-secret   \nsecond");
    assert.equal(await resolveInboundApiKey(fileConfig), "spaced-secret");
    for (const content of ["", "\nsecond-line"]) {
      writeFileSync(secretPath, content);
      await expectRejection(resolveInboundApiKey(fileConfig), {
        code: "E_AUTH",
        message: `cannot read secret file ${secretPath}`,
        nextAction: "Check the path and that the first line holds the secret.",
      });
    }
  } finally {
    removeTemp(secrets);
  }
  const missingPath = join(dir, "missing-secret.txt");
  await expectRejection(
    resolveInboundApiKey(
      makeHostConfig({ auth: { mode: "apiKey", apiKey: `file:${missingPath}` } }),
    ),
    {
      code: "E_AUTH",
      message: `cannot read secret file ${missingPath}`,
    },
  );
  await expectRejection(
    resolveInboundApiKey(makeHostConfig({ auth: { mode: "apiKey", apiKey: "no-colon" } })),
    {
      code: "E_INVALID_ARGUMENT",
      message: '"no-colon" is not a credential reference',
      nextAction: 'Use "env:NAME" or "file:path".',
    },
  );
  await expectRejection(
    resolveInboundApiKey(makeHostConfig({ auth: { mode: "apiKey", apiKey: "vault:x" } })),
    {
      code: "E_INVALID_ARGUMENT",
      message: 'unsupported credential scheme "vault"',
      nextAction: "Use env: or file:.",
    },
  );
});
