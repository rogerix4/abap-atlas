import test from "node:test";
import assert from "node:assert/strict";
import { InMemoryTransport, type McpServer } from "@modelcontextprotocol/server";

import { createServer } from "../src/mcp/server.js";
import { log, setLogLevel } from "../src/kernel/log.js";
import { serverVersion } from "../src/kernel/version.js";
import { makeFakeRust } from "./helpers/fake-rust.js";
import { captureStderr, waitFor } from "./helpers/temp.js";

interface JsonMessage {
  jsonrpc?: string;
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, any>;
  error?: { code?: number; message?: string; data?: unknown };
}

interface Connection {
  inbox: JsonMessage[];
  request: (method: string, params?: unknown) => Promise<JsonMessage>;
  notify: (method: string, params?: unknown) => Promise<void>;
  close: () => Promise<void>;
}

async function connect(server: McpServer): Promise<Connection> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const inbox: JsonMessage[] = [];
  const pending = new Map<number, (message: JsonMessage) => void>();
  let nextId = 1;
  clientTransport.onmessage = (message) => {
    const frame = message as unknown as JsonMessage;
    inbox.push(frame);
    if (typeof frame.id === "number" && pending.has(frame.id)) {
      const resolve = pending.get(frame.id)!;
      pending.delete(frame.id);
      resolve(frame);
    }
  };
  await server.connect(serverTransport);
  await clientTransport.start();
  const send = (message: Record<string, unknown>): Promise<void> =>
    clientTransport.send(message as unknown as Parameters<typeof clientTransport.send>[0]);
  const request = (method: string, params?: unknown): Promise<JsonMessage> => {
    const id = nextId;
    nextId += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`timed out waiting for ${method}`));
      }, 2000);
      pending.set(id, (message) => {
        clearTimeout(timer);
        resolve(message);
      });
      void send({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });
    });
  };
  const notify = (method: string, params?: unknown): Promise<void> =>
    send({ jsonrpc: "2.0", method, ...(params === undefined ? {} : { params }) });
  return {
    inbox,
    request,
    notify,
    close: async () => {
      await server.close().catch(() => undefined);
      await clientTransport.close().catch(() => undefined);
    },
  };
}

const initializeParams = {
  protocolVersion: "2025-06-18",
  capabilities: {},
  clientInfo: { name: "test-client", version: "1.0" },
};

async function handshake(connection: Connection): Promise<JsonMessage> {
  const initialized = await connection.request("initialize", initializeParams);
  await connection.notify("notifications/initialized", {});
  return initialized;
}

test("createServer initializes the backend and forwards tools, resources and prompts", async (t) => {
  const tools = [{ name: "adt_help", description: "help", inputSchema: { type: "object" } }];
  const callResult = {
    content: [{ type: "text", text: "ok" }],
    structuredContent: { ok: true },
    isError: true,
  };
  const fake = makeFakeRust({
    tools,
    callResult,
    resources: { resources: [{ uri: "adt-atlas://dev/discovery", name: "discovery" }] },
    resourceTemplates: {
      resourceTemplates: [{ uriTemplate: "adt-atlas://{system}/{type}/{name}" }],
    },
    readResult: { contents: [{ uri: "adt-atlas://dev/type/name", text: "source" }] },
    prompts: { prompts: [{ name: "adt_review" }] },
    promptResult: { messages: [{ role: "user", content: { type: "text", text: "go" } }] },
  });
  const connection = await connect(
    await createServer({ serverName: "custom-name", rust: fake.rust }),
  );
  t.after(() => connection.close());
  assert.equal(fake.calls[0]?.method, "ensureInitialized");
  const initialized = await handshake(connection);
  assert.equal(initialized.result?.protocolVersion, "2025-06-18");
  assert.deepEqual(initialized.result?.capabilities, {
    logging: {},
    tools: { listChanged: false },
    resources: { listChanged: false },
    prompts: { listChanged: false },
  });
  assert.deepEqual(initialized.result?.serverInfo, {
    name: "custom-name",
    version: serverVersion(),
  });
  assert.equal(initialized.result?.instructions, "Use adt_help first.");
  assert.deepEqual((await connection.request("tools/list", {})).result, { tools });
  const called = await connection.request("tools/call", { name: "adt_help", arguments: { a: 1 } });
  assert.deepEqual(called.result, callResult);
  await connection.request("tools/call", { name: "adt_help" });
  assert.deepEqual(
    fake.calls.filter((call) => call.method === "callTool"),
    [
      { method: "callTool", args: ["adt_help", { a: 1 }] },
      { method: "callTool", args: ["adt_help", {}] },
    ],
  );
  const toolsCall = await connection.request("tools/call", { name: "" });
  assert.equal(toolsCall.error?.code, -32603);
  assert.equal(toolsCall.error?.message, "tools/call needs params.name");
  assert.deepEqual((await connection.request("resources/list", {})).result, {
    resources: [{ uri: "adt-atlas://dev/discovery", name: "discovery" }],
  });
  assert.deepEqual((await connection.request("resources/templates/list", {})).result, {
    resourceTemplates: [{ uriTemplate: "adt-atlas://{system}/{type}/{name}" }],
  });
  assert.deepEqual(
    (await connection.request("resources/read", { uri: "adt-atlas://dev/type/name" })).result,
    { contents: [{ uri: "adt-atlas://dev/type/name", text: "source" }] },
  );
  const emptyUri = await connection.request("resources/read", { uri: "" });
  assert.equal(emptyUri.error?.message, "resources/read needs params.uri");
  assert.deepEqual((await connection.request("prompts/list", {})).result, {
    prompts: [{ name: "adt_review" }],
  });
  assert.deepEqual(
    (await connection.request("prompts/get", { name: "adt_review", arguments: { a: "b" } })).result,
    { messages: [{ role: "user", content: { type: "text", text: "go" } }] },
  );
  await connection.request("prompts/get", { name: "adt_review" });
  const emptyPrompt = await connection.request("prompts/get", { name: "" });
  assert.equal(emptyPrompt.error?.message, "prompts/get needs params.name");
  assert.deepEqual(
    fake.calls.filter((call) =>
      [
        "resourcesList",
        "resourceTemplatesList",
        "readResource",
        "promptsList",
        "getPrompt",
      ].includes(call.method),
    ),
    [
      { method: "resourcesList", args: [] },
      { method: "resourceTemplatesList", args: [] },
      { method: "readResource", args: ["adt-atlas://dev/type/name"] },
      { method: "promptsList", args: [] },
      { method: "getPrompt", args: ["adt_review", { a: "b" }] },
      { method: "getPrompt", args: ["adt_review", undefined] },
    ],
  );
  const second = makeFakeRust({ ensureInitializedResult: { instructions: 42 } });
  const connection2 = await connect(
    await createServer({ serverName: "second", rust: second.rust }),
  );
  t.after(() => connection2.close());
  const initialized2 = await handshake(connection2);
  assert.equal("instructions" in (initialized2.result ?? {}), false);
  assert.deepEqual(initialized2.result?.serverInfo, { name: "second", version: serverVersion() });
});

test("logging notifications attach after initialized and map levels", async (t) => {
  setLogLevel("debug");
  const fake = makeFakeRust();
  const connection = await connect(
    await createServer({ serverName: "abap-atlas", rust: fake.rust }),
  );
  t.after(() => connection.close());
  await handshake(connection);
  await connection.request("tools/list", {});
  const emitted = captureStderr(() => {
    log.info("hello", { a: 1 });
    log.warn("careful");
    log.debug("dbg", { d: 1 });
    log.error("boom", { code: "E1" });
  });
  assert.equal(
    emitted.output,
    'abap-atlas warn: careful {"level":"warn"}\nabap-atlas error: boom {"level":"error","code":"E1"}\n',
  );
  const notifications = await waitFor(() => {
    const found = connection.inbox.filter((frame) => frame.method === "notifications/message");
    return found.length >= 4 ? found : undefined;
  });
  assert.deepEqual(notifications, [
    {
      jsonrpc: "2.0",
      method: "notifications/message",
      params: { level: "info", logger: "abap-atlas", data: 'hello {"a":1}' },
    },
    {
      jsonrpc: "2.0",
      method: "notifications/message",
      params: { level: "warning", logger: "abap-atlas", data: 'careful {"level":"warn"}' },
    },
    {
      jsonrpc: "2.0",
      method: "notifications/message",
      params: { level: "debug", logger: "abap-atlas", data: 'dbg {"d":1}' },
    },
    {
      jsonrpc: "2.0",
      method: "notifications/message",
      params: { level: "error", logger: "abap-atlas", data: 'boom {"level":"error","code":"E1"}' },
    },
  ]);
});
