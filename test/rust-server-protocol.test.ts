import test, { after, type TestContext } from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { serverVersion } from "../src/kernel/version.js";
import {
  FakeSpawner,
  type FrameHandler,
  type JsonFrame,
  type SpawnRecord,
} from "./helpers/fake-child.js";
import { listenHttp } from "./helpers/http.js";
import { removeTemp, tempDir, waitFor, withEnv } from "./helpers/temp.js";

const realSpawn = childProcess.spawn;
const mutableChildProcess = childProcess as unknown as { spawn: typeof childProcess.spawn };
let activeSpawner: FakeSpawner | undefined;
mutableChildProcess.spawn = ((...args: Parameters<typeof childProcess.spawn>) => {
  if (!activeSpawner) throw new Error("unexpected child_process.spawn call");
  const [file, spawnArgs, options] = args as [
    string,
    string[] | undefined,
    Record<string, unknown> | undefined,
  ];
  return activeSpawner.handle(file, spawnArgs ?? [], options ?? {});
}) as unknown as typeof childProcess.spawn;
syncBuiltinESMExports();

const { RustServer } = await import("../src/kernel/rust-server.js");

after(() => {
  mutableChildProcess.spawn = realSpawn;
  syncBuiltinESMExports();
});

interface FixtureOptions {
  behavior?: FrameHandler;
  configPath?: string;
  systemId?: string;
  allowedOrigins?: ReadonlySet<string>;
  originSystems?: ReadonlyMap<string, string>;
  forwardedBearer?: string;
  env?: NodeJS.ProcessEnv;
  openHandler?: (url: string) => Promise<boolean> | boolean;
}

function createFixture(t: TestContext, options: FixtureOptions = {}) {
  const spawner = new FakeSpawner();
  spawner.behavior = options.behavior;
  activeSpawner = spawner;
  const dir = tempDir("atlas-rust-server");
  const binaryPath = join(dir, process.platform === "win32" ? "atlas-server.exe" : "atlas-server");
  writeFileSync(binaryPath, "fake-binary");
  const server = new RustServer({
    binaryPath,
    ...(options.configPath === undefined ? {} : { configPath: options.configPath }),
    ...(options.systemId === undefined ? {} : { systemId: options.systemId }),
    ...(options.allowedOrigins === undefined ? {} : { allowedOrigins: options.allowedOrigins }),
    ...(options.originSystems === undefined ? {} : { originSystems: options.originSystems }),
    ...(options.forwardedBearer === undefined ? {} : { forwardedBearer: options.forwardedBearer }),
    ...(options.env === undefined ? {} : { env: options.env }),
    ...(options.openHandler === undefined ? {} : { openHandler: options.openHandler }),
  });
  t.after(async () => {
    await server.close().catch(() => undefined);
    removeTemp(dir);
  });
  return { server, spawner, dir, binaryPath };
}

test("RustServer spawns with flags, initializes once and forwards the bearer", async (t) => {
  const frames: JsonFrame[] = [];
  const fixture = createFixture(t, {
    configPath: "C:/cfg/abap-atlas.config.jsonc",
    systemId: "DEV",
    forwardedBearer: "bearer-token",
    env: { ABAP_ATLAS_FAKE: "1" },
    behavior: (frame, child) => {
      frames.push(frame);
      if (frame.method === "initialize")
        child.sendResult(frame.id, { instructions: "Use adt_help first." });
      else if (frame.method === "tools/list")
        child.sendResult(frame.id, { tools: [{ name: "adt_help" }] });
    },
  });
  assert.deepEqual(await fixture.server.ensureInitialized(), {
    instructions: "Use adt_help first.",
  });
  assert.deepEqual(await fixture.server.ensureInitialized(), {
    instructions: "Use adt_help first.",
  });
  assert.equal(frames.length, 2);
  const spawned = fixture.spawner.spawns[0]!;
  assert.equal(spawned.file, fixture.binaryPath);
  assert.deepEqual(spawned.args, [
    "--host-bridge",
    "--config",
    "C:/cfg/abap-atlas.config.jsonc",
    "--system",
    "DEV",
  ]);
  assert.deepEqual(spawned.options, {
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
    env: { ABAP_ATLAS_FAKE: "1" },
  });
  assert.deepEqual(await fixture.server.toolList(), [{ name: "adt_help" }]);
  assert.deepEqual(frames[0], {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "abap-atlas-host", version: serverVersion() },
      forwardedBearer: "bearer-token",
    },
  });
  assert.deepEqual(frames[1], { jsonrpc: "2.0", method: "notifications/initialized", params: {} });
  assert.deepEqual(frames[2], { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  assert.equal(fixture.server.busy(), false);

  const minimal = createFixture(t, {
    behavior: (frame, child) => {
      if (frame.method === "initialize") child.sendResult(frame.id, {});
    },
  });
  await minimal.server.ensureInitialized();
  assert.deepEqual(minimal.spawner.spawns[0]!.args, ["--host-bridge"]);
  assert.deepEqual(minimal.spawner.spawns[0]!.options, {
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  assert.equal(
    "forwardedBearer" in
      (minimal.spawner.spawns[0]!.child.frames[0]!.params as Record<string, unknown>),
    false,
  );
});

test("RustServer frames request/response lines and forwards resources, prompts, doctor and secret", async (t) => {
  const behavior: FrameHandler = (frame, child) => {
    const id = frame.id;
    switch (frame.method) {
      case "initialize":
        child.sendResult(id, { instructions: "x" });
        break;
      case "resources/list":
        child.sendResult(id, { resources: [{ uri: "adt-atlas://dev/discovery" }] });
        break;
      case "resources/templates/list":
        child.sendResult(id, {
          resourceTemplates: [{ uriTemplate: "adt-atlas://{system}/{type}/{name}" }],
        });
        break;
      case "resources/read":
        child.sendResult(id, {
          contents: [{ uri: (frame.params as { uri: string }).uri, text: "src" }],
        });
        break;
      case "prompts/list":
        child.sendResult(id, { prompts: [{ name: "adt_review" }] });
        break;
      case "prompts/get":
        child.sendResult(id, {
          messages: [{ role: "user", content: { type: "text", text: "go" } }],
          echo: frame.params,
        });
        break;
      case "atlas/doctor":
        child.sendResult(id, { ok: true, systems: [], primarySystem: "dev" });
        break;
      case "atlas/secret":
        child.sendResult(id, { exitCode: 0, output: "done" });
        break;
      case "ping":
        child.sendResult(id, { pong: true });
        break;
      case "refuse":
        child.sendError(id, { code: -32000, message: "boom" });
        break;
      case "refuse-no-message":
        child.sendError(id, { code: -1 });
        break;
      case "noisy":
        child.sendRawStdout("not json\n");
        child.sendRawStdout('{"jsonrpc":"2.0","id":999,"result":{"ignored":true}}\n');
        child.sendRawStdout('{"jsonrpc":"2.0","result":{"noId":true}}\n');
        child.sendRawStdout('{"jsonrpc":"2.0","method":"some/notification"}\n');
        child.sendResult(id, { clean: true });
        break;
    }
  };
  const fixture = createFixture(t, { behavior });
  const { server } = fixture;
  assert.deepEqual(await server.resourcesList(), {
    resources: [{ uri: "adt-atlas://dev/discovery" }],
  });
  assert.deepEqual(await server.resourceTemplatesList(), {
    resourceTemplates: [{ uriTemplate: "adt-atlas://{system}/{type}/{name}" }],
  });
  assert.deepEqual(await server.readResource("adt-atlas://dev/x/y"), {
    contents: [{ uri: "adt-atlas://dev/x/y", text: "src" }],
  });
  assert.deepEqual(await server.promptsList(), { prompts: [{ name: "adt_review" }] });
  assert.deepEqual(await server.getPrompt("adt_review", { a: "b" }), {
    messages: [{ role: "user", content: { type: "text", text: "go" } }],
    echo: { name: "adt_review", arguments: { a: "b" } },
  });
  assert.deepEqual(await server.getPrompt("adt_review"), {
    messages: [{ role: "user", content: { type: "text", text: "go" } }],
    echo: { name: "adt_review" },
  });
  assert.deepEqual(await server.doctor(), { ok: true, systems: [], primarySystem: "dev" });
  assert.deepEqual(await server.secret(["set"], "secret-value"), { exitCode: 0, output: "done" });
  assert.deepEqual(await server.secret(["get"]), { exitCode: 0, output: "done" });
  assert.deepEqual(await server.request("ping"), { pong: true });
  assert.deepEqual(await server.request("noisy"), { clean: true });
  await assert.rejects(server.request("refuse"), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.equal(error.message, "boom");
    assert.equal((error as { code?: unknown }).code, -32000);
    return true;
  });
  await assert.rejects(server.request("refuse-no-message"), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.equal(error.message, "the Rust server refused it");
    assert.equal((error as { code?: unknown }).code, -1);
    return true;
  });
  const frames = fixture.spawner.spawns[0]!.child.frames;
  const ping = frames.find((frame) => frame.method === "ping");
  assert.ok(ping);
  assert.equal("params" in ping, false);
  const withSecret = frames.find(
    (frame) =>
      frame.method === "atlas/secret" &&
      (frame.params as { secret?: string }).secret === "secret-value",
  );
  assert.deepEqual(withSecret?.params, { args: ["set"], secret: "secret-value" });
  const withoutSecret = frames.filter(
    (frame) =>
      frame.method === "atlas/secret" && !("secret" in (frame.params as Record<string, unknown>)),
  );
  assert.deepEqual(withoutSecret.at(-1)?.params, { args: ["get"] });
});

test("RustServer callTool maps content, structuredContent, isError and timeout answers", async (t) => {
  const behavior: FrameHandler = (frame, child) => {
    if (frame.method === "initialize") {
      child.sendResult(frame.id, { instructions: "" });
      return;
    }
    if (frame.method !== "tools/call") return;
    const params = frame.params as { name: string };
    if (params.name === "filter") {
      child.sendResult(frame.id, {
        content: [
          { type: "text", text: "a" },
          { type: "image", data: "x" },
          { foo: 1 },
          null,
          { type: "resource_link", uri: "u" },
        ],
        structuredContent: [1, 2],
        isError: true,
      });
    } else if (params.name === "null-structured") {
      child.sendResult(frame.id, {
        content: [{ type: "text", text: "x" }],
        structuredContent: null,
        isError: "yes",
      });
    } else if (params.name === "empty") {
      child.sendResult(frame.id, {});
    } else {
      setTimeout(
        () =>
          child.sendResult(frame.id, { content: [{ type: "text", text: `late-${params.name}` }] }),
        params.name === "slow0" ? 50 : 200,
      );
    }
  };
  const fixture = createFixture(t, { behavior });
  const { server } = fixture;
  assert.deepEqual(await server.callTool("filter", { k: 1 }), {
    content: [
      { type: "text", text: "a" },
      { type: "image", data: "x" },
      { type: "resource_link", uri: "u" },
    ],
    structuredContent: [1, 2],
    isError: true,
  });
  assert.deepEqual(await server.callTool("null-structured", undefined), {
    content: [{ type: "text", text: "x" }],
    structuredContent: null,
  });
  assert.deepEqual(await server.callTool("empty", {}), { content: [] });
  const frames = fixture.spawner.spawns[0]!.child.frames.filter(
    (frame) => frame.method === "tools/call",
  );
  assert.deepEqual(frames[0]?.params, { name: "filter", arguments: { k: 1 } });
  assert.deepEqual(frames[1]?.params, { name: "null-structured", arguments: {} });
  assert.deepEqual(frames[2]?.params, { name: "empty", arguments: {} });
  await withEnv({ ABAP_ATLAS_TOOL_TIMEOUT_MS: "40" }, async () => {
    const answer = await server.callTool("slow", {});
    const expectedPayload = {
      ok: false,
      code: "E_TIMEOUT",
      message:
        "the tool call exceeded its 40 ms ceiling and may still be running in the SAP system",
      nextAction:
        "Confirm a write by reading it back, narrow a read (smaller maxResults, a filter, fewer objects), or raise ABAP_ATLAS_TOOL_TIMEOUT_MS (0 disables it).",
    };
    assert.deepEqual(answer, {
      content: [{ type: "text", text: JSON.stringify(expectedPayload) }],
      isError: true,
    });
    assert.equal(server.busy(), true);
    await waitFor(() => !server.busy());
  });
  await withEnv({ ABAP_ATLAS_TOOL_TIMEOUT_MS: "0" }, async () => {
    const pending = server.callTool("slow0", {});
    await waitFor(() => server.busy());
    assert.deepEqual(await pending, { content: [{ type: "text", text: "late-slow0" }] });
    assert.equal(server.busy(), false);
  });
});

test("RustServer serves host/http callbacks and maps callback errors", async (t) => {
  const received: Array<{
    method?: string;
    url?: string;
    headers: Record<string, string | string[] | undefined>;
    body: string;
  }> = [];
  const httpServer = await listenHttp((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      received.push({
        method: request.method,
        url: request.url,
        headers: request.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      });
      response.writeHead(200, { "content-type": "text/plain", "x-reply": "yes" });
      response.end("callback-body");
    });
  });
  t.after(() => httpServer.close());
  const replies = new Map<string, JsonFrame>();
  let toolListId: unknown;
  const behavior: FrameHandler = (frame, child) => {
    if (frame.method === "initialize") {
      child.sendResult(frame.id, { instructions: "" });
    } else if (frame.method === "tools/list") {
      toolListId = frame.id;
      child.sendFrame({
        jsonrpc: "2.0",
        id: "cb-http",
        method: "host/http",
        params: {
          url: `${httpServer.origin}/echo`,
          method: "POST",
          headers: [["x-test", "1"]],
          bodyBase64: Buffer.from("hello").toString("base64"),
          timeoutMs: 2000,
          maxResponseBytes: 1024,
        },
      });
    } else if (typeof frame.id === "string") {
      replies.set(frame.id, frame);
      if (frame.id === "cb-http")
        child.sendFrame({
          jsonrpc: "2.0",
          id: "cb-outside",
          method: "host/http",
          params: { url: "http://127.0.0.2:1/not-allowed" },
        });
      else if (frame.id === "cb-outside")
        child.sendFrame({
          jsonrpc: "2.0",
          id: "cb-defaults",
          method: "host/http",
          params: { url: `${httpServer.origin}/defaults` },
        });
      else if (frame.id === "cb-defaults")
        child.sendFrame({ jsonrpc: "2.0", id: "cb-unknown", method: "host/unknown", params: {} });
      else if (frame.id === "cb-unknown") child.sendResult(toolListId, { tools: [{ name: "ok" }] });
    }
  };
  const fixture = createFixture(t, {
    behavior,
    allowedOrigins: new Set([httpServer.origin]),
    originSystems: new Map([[httpServer.origin, "DEV"]]),
  });
  assert.deepEqual(await fixture.server.toolList(), [{ name: "ok" }]);
  const httpReply = replies.get("cb-http")!;
  assert.equal("error" in httpReply, false);
  const httpResult = httpReply.result as {
    status: number;
    headers: Array<[string, string]>;
    bodyBase64: string;
  };
  assert.equal(httpResult.status, 200);
  assert.equal(Buffer.from(httpResult.bodyBase64, "base64").toString("utf8"), "callback-body");
  const headerMap = new Map(httpResult.headers.map(([name, value]) => [name.toLowerCase(), value]));
  assert.equal(headerMap.get("content-type"), "text/plain");
  assert.equal(headerMap.get("x-reply"), "yes");
  const posted = received.find((entry) => entry.url === "/echo")!;
  assert.equal(posted.method, "POST");
  assert.equal(posted.body, "hello");
  assert.equal(posted.headers["x-test"], "1");
  assert.deepEqual(replies.get("cb-outside")?.error, {
    code: -32000,
    message: "request URL is outside the configured origins",
    data: { code: "ADT_INVALID_REQUEST", outcomeUnknown: false },
  });
  const defaults = replies.get("cb-defaults")!;
  assert.equal("error" in defaults, false);
  assert.equal((defaults.result as { status: number }).status, 200);
  assert.equal(received.find((entry) => entry.url === "/defaults")?.method, "GET");
  assert.deepEqual(replies.get("cb-unknown")?.error, {
    code: -32000,
    message: "unsupported host callback method: host/unknown",
  });
});

test("RustServer host/open validates local auth URLs and honors handlers and suppression", async (t) => {
  async function openReplies(
    openHandler: ((url: string) => boolean) | undefined,
    urls: string[],
  ): Promise<JsonFrame[]> {
    const replies: JsonFrame[] = [];
    let toolListId: unknown;
    let index = 0;
    const sendNext = (child: {
      sendFrame: (frame: JsonFrame) => void;
      sendResult: (id: unknown, result: unknown) => void;
    }): void => {
      if (index >= urls.length) {
        child.sendResult(toolListId, { tools: [] });
        return;
      }
      const id = `cb-open-${index}`;
      child.sendFrame({ jsonrpc: "2.0", id, method: "host/open", params: { url: urls[index]! } });
      index += 1;
    };
    const fixture = createFixture(t, {
      ...(openHandler === undefined ? {} : { openHandler }),
      behavior: (frame, child) => {
        if (frame.method === "initialize") child.sendResult(frame.id, { instructions: "" });
        else if (frame.method === "tools/list") {
          toolListId = frame.id;
          sendNext(child);
        } else if (typeof frame.id === "string") {
          replies.push(frame);
          sendNext(child);
        }
      },
    });
    await fixture.server.toolList();
    return replies;
  }
  const opened: string[] = [];
  const handled = await openReplies(
    (url) => {
      opened.push(url);
      return url.endsWith("abcdef");
    },
    ["http://127.0.0.1:1234/auth/abcdef", "http://127.0.0.1:9/auth/ABCDEF09"],
  );
  assert.deepEqual(
    handled.map((reply) => reply.result),
    [{ opened: true }, { opened: false }],
  );
  assert.deepEqual(opened, [
    "http://127.0.0.1:1234/auth/abcdef",
    "http://127.0.0.1:9/auth/ABCDEF09",
  ]);
  let invalidUrlCalls = 0;
  const invalid = await openReplies(() => {
    invalidUrlCalls += 1;
    return true;
  }, [
    "https://127.0.0.1:1234/auth/abcdef",
    "http://localhost:1234/auth/abcdef",
    "http://127.0.0.1:1234/auth/xyz",
    "http://127.0.0.1:1234/other/abcdef",
  ]);
  assert.equal(invalidUrlCalls, 0);
  assert.equal(invalid.length, 4);
  for (const reply of invalid)
    assert.deepEqual(reply.error, { code: -32000, message: "refusing to open non-local auth URL" });
  const validUrl = "http://127.0.0.1:1234/auth/abcdef";
  for (const env of [
    { ABAP_ATLAS_NO_BROWSER: "1", CI: undefined, NODE_TEST_CONTEXT: undefined },
    { ABAP_ATLAS_NO_BROWSER: undefined, CI: "1", NODE_TEST_CONTEXT: undefined },
    { ABAP_ATLAS_NO_BROWSER: undefined, CI: undefined, NODE_TEST_CONTEXT: "child" },
  ]) {
    await withEnv(env, async () => {
      assert.deepEqual((await openReplies(undefined, [validUrl]))[0]?.result, { opened: false });
    });
  }
});

test("RustServer rejects pending waiters on close or child exit and restarts cleanly", async (t) => {
  const behaviorFor = (mode: "close" | "exit"): FrameHandler => {
    const seen: SpawnRecord[] = [];
    return (frame, child, record) => {
      if (!seen.includes(record)) seen.push(record);
      const index = seen.indexOf(record);
      if (frame.method === "initialize")
        child.sendResult(frame.id, { instructions: `child-${index}` });
      else if (frame.method === "tools/list") {
        if (index === 0) {
          if (mode === "exit") setTimeout(() => child.exit(3), 10);
          return;
        }
        child.sendResult(frame.id, { tools: [{ name: "after-restart" }] });
      }
    };
  };
  for (const mode of ["close", "exit"] as const) {
    const fixture = createFixture(t, { behavior: behaviorFor(mode) });
    await fixture.server.ensureInitialized();
    const pending = fixture.server.toolList();
    await waitFor(() => fixture.server.busy());
    if (mode === "close") await fixture.server.close();
    await assert.rejects(
      pending,
      mode === "close" ? /the Rust server was closed/ : /the Rust server stopped \(exit 3\)/,
    );
    assert.equal(fixture.server.busy(), false);
    assert.deepEqual(await fixture.server.toolList(), [{ name: "after-restart" }]);
    assert.equal(fixture.spawner.spawns.length, 2);
    assert.deepEqual(
      fixture.spawner.spawns[1]!.child.frames.map((frame) => frame.method),
      ["initialize", "notifications/initialized", "tools/list"],
    );
  }
});
