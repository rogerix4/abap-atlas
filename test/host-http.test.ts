import test from "node:test";
import assert from "node:assert/strict";
import type { IncomingHttpHeaders } from "node:http";

import { HostHttpError, sendHostHttp } from "../src/kernel/host-http.js";
import { listenHttp } from "./helpers/http.js";

type HostHttpRequest = Parameters<typeof sendHostHttp>[0];

function makeRequest(url: string, overrides: Partial<HostHttpRequest> = {}): HostHttpRequest {
  return {
    url,
    method: "GET",
    headers: [],
    body: new Uint8Array(),
    timeoutMs: 1000,
    maxResponseBytes: 1024 * 1024,
    ...overrides,
  };
}

async function expectHttpError(
  promise: Promise<unknown>,
  code: string,
  message: string,
  outcomeUnknown: boolean,
): Promise<HostHttpError> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof HostHttpError, `expected HostHttpError, got ${String(caught)}`);
  assert.equal(caught.name, "HostHttpError");
  assert.equal(caught.code, code);
  assert.equal(caught.message, message);
  assert.equal(caught.outcomeUnknown, outcomeUnknown);
  return caught;
}

test("HostHttpError carries code, message and outcomeUnknown, and sendHostHttp validates URLs", async () => {
  const error = new HostHttpError("ADT_X", "something failed", true);
  assert.equal(error.name, "HostHttpError");
  assert.ok(error instanceof Error);
  assert.equal(error.code, "ADT_X");
  assert.equal(error.message, "something failed");
  assert.equal(error.outcomeUnknown, true);
  const origin = "http://127.0.0.1:1";
  const allowed = new Set([origin]);
  await expectHttpError(
    sendHostHttp(makeRequest("not a url"), allowed),
    "ADT_INVALID_REQUEST",
    "request URL is invalid",
    false,
  );
  for (const url of [
    "ftp://127.0.0.1:1/x",
    "http://user:pass@127.0.0.1:1/x",
    "http://127.0.0.1:1/x#frag",
    "http://127.0.0.1:2/x",
  ]) {
    await expectHttpError(
      sendHostHttp(makeRequest(url), allowed),
      "ADT_INVALID_REQUEST",
      "request URL is outside the configured origins",
      false,
    );
  }
});

test("sendHostHttp validates methods, timeouts, sizes, body and headers", async () => {
  const origin = "http://127.0.0.1:1";
  const allowed = new Set([origin]);
  const cases: Array<[Partial<HostHttpRequest>, string]> = [
    [{ method: "TRACE" }, "request method is not supported"],
    [{ method: "get" }, "request method is not supported"],
    [{ timeoutMs: 0 }, "request timeout is outside the supported range"],
    [{ timeoutMs: 3_600_001 }, "request timeout is outside the supported range"],
    [{ timeoutMs: 1.5 }, "request timeout is outside the supported range"],
    [{ maxResponseBytes: -1 }, "request or response size exceeds the supported range"],
    [
      { maxResponseBytes: 64 * 1024 * 1024 + 1 },
      "request or response size exceeds the supported range",
    ],
    [
      { body: new Uint8Array(64 * 1024 * 1024 + 1) },
      "request or response size exceeds the supported range",
    ],
    [{ headers: [["Host", "example.test"]] }, "request header is not allowed"],
    [{ headers: [["content-length", "2"]] }, "request header is not allowed"],
    [
      {
        headers: [
          ["X-A", "1"],
          ["x-a", "2"],
        ],
      },
      "request header is not allowed",
    ],
    [{ headers: [["bad name", "v"]] }, "request header is invalid"],
    [{ headers: [["x-test", "line1\r\nline2"]] }, "request header is invalid"],
  ];
  for (const [overrides, message] of cases) {
    await expectHttpError(
      sendHostHttp(makeRequest(`${origin}/x`, { method: "POST", ...overrides }), allowed),
      "ADT_INVALID_REQUEST",
      message,
      false,
    );
  }
});

test("sendHostHttp round-trips POST bodies, content-length and response headers", async (t) => {
  const requests: Array<{
    method?: string;
    url?: string;
    headers: IncomingHttpHeaders;
    body: Buffer;
  }> = [];
  const server = await listenHttp((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      requests.push({
        method: request.method,
        url: request.url,
        headers: request.headers,
        body: Buffer.concat(chunks),
      });
      if (request.url === "/echo?x=1") {
        response.setHeader("set-cookie", ["a=1; Path=/", "b=2; Path=/"]);
        response.setHeader("X-Answer", "Yes");
        response.writeHead(201, { "content-type": "text/plain" });
        response.end("response-body");
      } else if (request.url === "/empty") {
        response.writeHead(200, { "content-type": "text/plain" });
        response.end("x");
      } else {
        response.writeHead(204);
        response.end();
      }
    });
  });
  t.after(() => server.close());
  const allowed = new Set([server.origin]);
  const answer = await sendHostHttp(
    makeRequest(`${server.origin}/echo?x=1`, {
      method: "POST",
      headers: [
        ["X-Custom", "Val"],
        ["accept", "text/plain"],
      ],
      body: Buffer.from("hello body"),
      timeoutMs: 5000,
      maxResponseBytes: 1024,
    }),
    allowed,
  );
  assert.equal(answer.status, 201);
  assert.equal(answer.body.toString("utf8"), "response-body");
  const grouped = new Map<string, string[]>();
  for (const [name, value] of answer.headers) {
    const key = name.toLowerCase();
    grouped.set(key, [...(grouped.get(key) ?? []), value]);
  }
  assert.deepEqual(grouped.get("set-cookie")?.sort(), ["a=1; Path=/", "b=2; Path=/"].sort());
  assert.deepEqual(grouped.get("x-answer"), ["Yes"]);
  assert.deepEqual(grouped.get("content-type"), ["text/plain"]);
  const posted = requests[0]!;
  assert.equal(posted.method, "POST");
  assert.equal(posted.url, "/echo?x=1");
  assert.equal(posted.headers["x-custom"], "Val");
  assert.equal(posted.headers["accept"], "text/plain");
  assert.equal(posted.headers["content-length"], "10");
  assert.equal(posted.body.toString("utf8"), "hello body");
  const empty = await sendHostHttp(
    makeRequest(`${server.origin}/empty`, { timeoutMs: 5000, maxResponseBytes: 1024 }),
    allowed,
  );
  assert.equal(empty.status, 200);
  assert.equal(empty.body.toString("utf8"), "x");
  assert.equal(requests[1]!.method, "GET");
  assert.equal(requests[1]!.headers["content-length"], undefined);
  assert.equal(requests[1]!.body.length, 0);
  const noContent = await sendHostHttp(
    makeRequest(`${server.origin}/no-content`, { timeoutMs: 5000, maxResponseBytes: 0 }),
    allowed,
  );
  assert.equal(noContent.status, 204);
  assert.equal(noContent.body.length, 0);
});

test("sendHostHttp maps timeout, network, oversize and early close with redacted who", async (t) => {
  const server = await listenHttp((request, response) => {
    if (request.url === "/slow") {
      const timer = setTimeout(() => {
        if (!response.writableEnded) response.end("late");
      }, 1000);
      response.on("close", () => clearTimeout(timer));
    } else if (request.url === "/big") {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("0123456789");
    } else {
      response.writeHead(200, { "content-length": "100" });
      response.write("partial");
      setTimeout(() => response.socket?.destroy(), 20);
    }
  });
  t.after(() => server.close());
  const allowed = new Set([server.origin]);
  const slow = makeRequest(`${server.origin}/slow`, { timeoutMs: 60, maxResponseBytes: 1024 });
  const timeout = await expectHttpError(
    sendHostHttp(slow, allowed),
    "E_TIMEOUT",
    `http://<host>:${server.port}: timed out after 60 ms`,
    true,
  );
  assert.ok(!timeout.message.includes("127.0.0.1"));
  await expectHttpError(
    sendHostHttp(slow, allowed, new Map([[server.origin, "QA1"]])),
    "E_TIMEOUT",
    "QA1: timed out after 60 ms",
    true,
  );
  await expectHttpError(
    sendHostHttp(
      makeRequest(`${server.origin}/big`, { timeoutMs: 5000, maxResponseBytes: 5 }),
      allowed,
    ),
    "ADT_RESPONSE_TOO_LARGE",
    "response exceeds its size limit",
    true,
  );
  await expectHttpError(
    sendHostHttp(
      makeRequest(`${server.origin}/partial`, { timeoutMs: 5000, maxResponseBytes: 1024 }),
      allowed,
    ),
    "ADT_READ",
    `http://<host>:${server.port}: connection closed before the answer was complete`,
    true,
  );
  const refused = "http://127.0.0.2:1";
  await expectHttpError(
    sendHostHttp(makeRequest(`${refused}/sap`), new Set([refused])),
    "ADT_NETWORK",
    "http://<host>:1: unreachable (connection refused)",
    false,
  );
});
