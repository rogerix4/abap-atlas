import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { McpServer } from "@modelcontextprotocol/server";

import { run, type HostLogger, type HostRunnerOptions } from "../src/cli.js";
import type { HttpServeOptions } from "../src/core/http-server.js";
import type { ToolRuntime } from "../src/kernel/core-contract.js";
import { FakeCoreBackend } from "./helpers/fake-backend.js";
import { removeTemp, tempDir, waitFor, withEnv } from "./helpers/temp.js";

const DEV_CLIENT = "1" + "00";
const QAS_CLIENT = "2" + "00";

class MemoryWriter {
  text = "";
  write(text: string): boolean {
    this.text += text;
    return true;
  }
}

class MemoryLogger implements HostLogger {
  levels: Array<string | undefined> = [];
  infos: Array<{ message: string; fields?: Record<string, unknown> }> = [];
  warns: Array<{ message: string; fields?: Record<string, unknown> }> = [];
  setLevel(level: string | undefined): void {
    this.levels.push(level);
  }
  info(message: string, fields?: Record<string, unknown>): void {
    this.infos.push(fields === undefined ? { message } : { message, fields });
  }
  warn(message: string, fields?: Record<string, unknown>): void {
    this.warns.push(fields === undefined ? { message } : { message, fields });
  }
}

interface ConfigShape {
  transport?: "stdio" | "http";
  forwardBearer?: boolean;
  startSystems?: string[];
  auth?: Record<string, unknown>;
}

function writeConfig(dir: string, name: string, options: ConfigShape = {}): string {
  const path = join(dir, name);
  writeFileSync(
    path,
    JSON.stringify({
      ...(options.startSystems ? { startSystems: options.startSystems } : {}),
      server: {
        name: "test-atlas",
        logLevel: "warn",
        ...(options.transport ? { transport: options.transport } : {}),
        ...(options.forwardBearer ? { forwardBearer: true } : {}),
        ...(options.auth ? { auth: options.auth } : {}),
      },
      systems: [
        {
          id: "dev",
          mode: "dev",
          endpoint: { url: "https://dev.example:44300/sap/bc/adt" },
          auth: { type: "basic" },
        },
        {
          id: "qas",
          mode: "qas",
          endpoint: { url: "https://qas.example:44300/sap/bc/adt" },
          auth: { type: "basic" },
        },
      ],
    }),
  );
  return path;
}

function createBackendFactory(
  created: FakeCoreBackend[],
  behavior: ConstructorParameters<typeof FakeCoreBackend>[1] = {},
): NonNullable<HostRunnerOptions["backendFactory"]> {
  return (options) => {
    const backend = new FakeCoreBackend(options, behavior);
    created.push(backend);
    return backend;
  };
}

function createServerRecorder(
  contexts: Array<{ serverName: string; rust: ToolRuntime }>,
): NonNullable<HostRunnerOptions["createServer"]> {
  return async (context) => {
    contexts.push({ serverName: context.serverName, rust: context.rust });
    return {} as McpServer;
  };
}

test("HostRunner doctor prints the report, warnings, log level and exit code", async () => {
  const dir = tempDir("atlas-host-doctor");
  try {
    const path = writeConfig(dir, "doctor.jsonc", { startSystems: ["ghost"] });
    const stdout = new MemoryWriter();
    const logger = new MemoryLogger();
    const created: FakeCoreBackend[] = [];
    const code = await run(["doctor", "--config", path, "--system", "qas"], {
      env: { ABAP_ATLAS_LOG_LEVEL: "debug" },
      stdout,
      stderr: new MemoryWriter(),
      logger,
      backendFactory: createBackendFactory(created, {
        doctorReport: {
          ok: true,
          systems: [
            {
              id: "dev",
              mode: "dev",
              client: DEV_CLIENT,
              policySummary: "mode=dev",
              ok: true,
              csrfPrefix: "abc123",
              collections: 5,
              journal: "/var/journal",
              backups: "/var/backups",
            },
            { id: "qas", mode: "qas", client: QAS_CLIENT, policySummary: "mode=qas", ok: true },
          ],
        },
      }),
    });
    assert.equal(code, 0);
    assert.equal(
      stdout.text,
      `config: ${path}\n` +
        "warning: ghost is listed in startSystems but is not a configured system; it is not started.\n" +
        "primary system: qas\n" +
        "policy dev (dev): mode=dev\n" +
        "journal dev: /var/journal\n" +
        "backups dev: /var/backups\n" +
        `ok   dev (dev, client ${DEV_CLIENT}): csrf abc123..., 5 collections\n` +
        "policy qas (qas): mode=qas\n" +
        `ok   qas (qas, client ${QAS_CLIENT}): csrf ..., 0 collections\n`,
    );
    assert.deepEqual(logger.levels, ["debug"]);
    assert.equal(created[0]!.closeCount, 1);
    const options = created[0]!.options!;
    assert.equal(options.configPath, path);
    assert.equal(options.systemId, "qas");
    assert.deepEqual([...(options.allowedOrigins ?? [])].sort(), [
      "https://dev.example:44300",
      "https://qas.example:44300",
    ]);
    assert.deepEqual(
      [...(options.originSystems ?? new Map())],
      [
        ["https://dev.example:44300", "dev"],
        ["https://qas.example:44300", "qas"],
      ],
    );

    const failStdout = new MemoryWriter();
    const failCreated: FakeCoreBackend[] = [];
    const failCode = await run(["doctor", "--config", path], {
      env: {},
      stdout: failStdout,
      stderr: new MemoryWriter(),
      logger: new MemoryLogger(),
      backendFactory: createBackendFactory(failCreated, {
        doctorReport: {
          ok: false,
          primarySystem: "dev",
          systems: [
            {
              id: "s1",
              mode: "dev",
              client: "1",
              policySummary: "p1",
              ok: false,
              journal: null,
              backups: "",
              error: { code: "E_LIVE" },
            },
            {
              id: "s2",
              mode: "dev",
              client: "1",
              policySummary: "p2",
              ok: false,
              error: { message: "only message" },
            },
            { id: "s3", mode: "dev", client: "1", policySummary: "p3", ok: false },
          ],
        },
      }),
    });
    assert.equal(failCode, 1);
    assert.equal(
      failStdout.text,
      `config: ${path}\n` +
        "warning: ghost is listed in startSystems but is not a configured system; it is not started.\n" +
        "primary system: dev\n" +
        "policy s1 (dev): p1\n" +
        "fail s1: E_LIVE: \n" +
        "policy s2 (dev): p2\n" +
        "fail s2: only message\n" +
        "policy s3 (dev): p3\n" +
        "fail s3: failed\n",
    );
    assert.equal(failCreated[0]!.closeCount, 1);
  } finally {
    removeTemp(dir);
  }
});

test("HostRunner secret strips host flags, reads stdin only for set and returns the exit code", async () => {
  const dir = tempDir("atlas-host-secret");
  try {
    const path = writeConfig(dir, "secret.jsonc");
    const created: FakeCoreBackend[] = [];
    const stdout = new MemoryWriter();
    let stdinCalls = 0;
    const code = await run(["secret", "--config", path, "set", "--system", "dev"], {
      env: {},
      stdout,
      stderr: new MemoryWriter(),
      logger: new MemoryLogger(),
      readStdin: async () => {
        stdinCalls += 1;
        return "top-secret";
      },
      backendFactory: createBackendFactory(created, {
        secretResult: { exitCode: 0, output: "stored\n" },
      }),
    });
    assert.equal(code, 0);
    assert.equal(stdout.text, "stored\n");
    assert.equal(stdinCalls, 1);
    assert.deepEqual(created[0]!.options, { configPath: path });
    assert.deepEqual(
      created[0]!.calls.filter((call) => call.method === "secret"),
      [{ method: "secret", args: [["set"], "top-secret"] }],
    );
    assert.equal(created[0]!.closeCount, 1);

    const getCreated: FakeCoreBackend[] = [];
    let getStdinCalls = 0;
    const getStdout = new MemoryWriter();
    const getCode = await run(["secret", "get", "--config", path], {
      env: {},
      stdout: getStdout,
      stderr: new MemoryWriter(),
      logger: new MemoryLogger(),
      readStdin: async () => {
        getStdinCalls += 1;
        return "unused";
      },
      backendFactory: createBackendFactory(getCreated, {
        secretResult: { exitCode: 7, output: "" },
      }),
    });
    assert.equal(getCode, 7);
    assert.equal(getStdout.text, "");
    assert.equal(getStdinCalls, 0);
    assert.deepEqual(
      getCreated[0]!.calls.filter((call) => call.method === "secret"),
      [{ method: "secret", args: [["get"], undefined] }],
    );
    assert.equal(getCreated[0]!.closeCount, 1);
  } finally {
    removeTemp(dir);
  }
});

test("HostRunner serve selects stdio, initializes before serving and reports config errors", async () => {
  const dir = tempDir("atlas-host-serve");
  try {
    const path = writeConfig(dir, "stdio.jsonc", { startSystems: ["ghost", "qas"] });
    const logger = new MemoryLogger();
    const created: FakeCoreBackend[] = [];
    const contexts: Array<{ serverName: string; rust: ToolRuntime }> = [];
    let httpCalls = 0;
    let orderOk = false;
    let buildStdio: (() => Promise<unknown>) | undefined;
    const code = await run(["serve", "--config", path], {
      env: {},
      stdout: new MemoryWriter(),
      stderr: new MemoryWriter(),
      logger,
      backendFactory: createBackendFactory(created),
      createServer: createServerRecorder(contexts),
      serveHttp: async () => {
        httpCalls += 1;
        return { port: 1, close: async () => undefined };
      },
      serveStdio: (factory) => {
        orderOk = created[0]!.calls.some((call) => call.method === "ensureInitialized");
        buildStdio = async () => await factory({} as never);
        return { close: async () => undefined };
      },
      onSignal: () => undefined,
      exit: () => undefined,
    });
    assert.equal(code, undefined);
    assert.equal(httpCalls, 0);
    assert.equal(orderOk, true);
    assert.deepEqual(logger.levels, ["warn"]);
    assert.deepEqual(logger.warns, [
      {
        message:
          "ghost is listed in startSystems but is not a configured system; it is not started.",
      },
    ]);
    assert.deepEqual(logger.infos.find((entry) => entry.message === "ready")?.fields, {
      config: basename(path),
      systems: 1,
      primary: "qas",
    });
    assert.ok(buildStdio);
    await buildStdio();
    assert.equal(contexts[0]!.serverName, "test-atlas");
    assert.equal(contexts[0]!.rust, created[0]);

    const missing = join(dir, "missing.jsonc");
    const failedCreated: FakeCoreBackend[] = [];
    const missingErr = new MemoryWriter();
    const missingCode = await run(["--config", missing], {
      env: {},
      stdout: new MemoryWriter(),
      stderr: missingErr,
      logger: new MemoryLogger(),
      backendFactory: createBackendFactory(failedCreated),
    });
    assert.equal(missingCode, 1);
    assert.equal(missingErr.text, `abap-atlas: cannot read configuration ${missing}\n`);
    assert.equal(failedCreated.length, 0);
    const overrideErr = new MemoryWriter();
    const overrideCode = await run(["--config", path, "--system", "ghost"], {
      env: {},
      stdout: new MemoryWriter(),
      stderr: overrideErr,
      logger: new MemoryLogger(),
      backendFactory: createBackendFactory(failedCreated),
    });
    assert.equal(overrideCode, 1);
    assert.equal(
      overrideErr.text,
      `abap-atlas: --system "ghost" is not a configured system in ${path}\n`,
    );
    assert.equal(failedCreated.length, 0);
  } finally {
    removeTemp(dir);
  }
});

test("HostRunner serve wires the apiKey, forwarded-bearer pool cap and signal shutdown", async () => {
  const dir = tempDir("atlas-host-http");
  try {
    const path = writeConfig(dir, "http.jsonc", {
      transport: "stdio",
      forwardBearer: true,
      auth: { mode: "apiKey", apiKey: "env:ATLAS_HOST_TEST_KEY" },
    });
    await withEnv({ ATLAS_HOST_TEST_KEY: "inbound-secret" }, async () => {
      const logger = new MemoryLogger();
      const created: FakeCoreBackend[] = [];
      const contexts: Array<{ serverName: string; rust: ToolRuntime }> = [];
      const handlers = new Map<string, () => void>();
      const exits: number[] = [];
      let captured: HttpServeOptions | undefined;
      const code = await run(["serve", "--config", path, "--http"], {
        env: {},
        stdout: new MemoryWriter(),
        stderr: new MemoryWriter(),
        logger,
        backendFactory: createBackendFactory(created),
        createServer: createServerRecorder(contexts),
        serveHttp: async (httpOptions) => {
          captured = httpOptions;
          assert.equal(
            created[0]!.calls.some((call) => call.method === "ensureInitialized"),
            true,
          );
          return { port: 9876, close: async () => undefined };
        },
        serveStdio: () => {
          throw new Error("stdio should not be selected");
        },
        onSignal: (signal, handler) => {
          handlers.set(signal, handler);
        },
        exit: (exitCode) => {
          exits.push(exitCode);
        },
      });
      assert.equal(code, undefined);
      assert.ok(captured);
      assert.equal(captured.apiKey, "inbound-secret");
      assert.equal(captured.config.server.transport, "http");
      assert.deepEqual(logger.infos.find((info) => info.message === "ready")?.fields, {
        config: basename(path),
        transport: "http",
        port: 9876,
        systems: 2,
        primary: "dev",
      });
      const shared = created[0]!;
      for (let index = 0; index < 17; index++) await captured.build(`token-${index}`);
      assert.equal(created.length, 18);
      assert.equal(contexts.length, 17);
      const tokenBackends = created.slice(1);
      for (let index = 0; index < 17; index++) {
        assert.equal(tokenBackends[index]!.options?.forwardedBearer, `token-${index}`);
        assert.equal(contexts[index]!.rust, tokenBackends[index]);
      }
      assert.equal(tokenBackends[0]!.closeCount, 1);
      for (const backend of tokenBackends.slice(1)) assert.equal(backend.closeCount, 0);
      await captured.build("token-16");
      await captured.build();
      assert.equal(created.length, 18);
      assert.equal(contexts.at(-1)?.rust, shared);
      assert.deepEqual([...handlers.keys()].sort(), ["SIGINT", "SIGTERM"]);
      handlers.get("SIGINT")!();
      await waitFor(() => exits.length > 0);
      assert.deepEqual(exits, [0]);
      assert.equal(shared.closeCount, 1);
      for (const backend of tokenBackends) assert.equal(backend.closeCount, 1);
      assert.deepEqual(logger.infos.find((entry) => entry.message === "shutting down")?.fields, {
        signal: "SIGINT",
      });
    });
  } finally {
    removeTemp(dir);
  }
});
