import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { AtlasError } from "../src/kernel/errors.js";
import {
  RustServer,
  rustServerPath,
  toolTimeoutMs,
  verifyBinaryManifest,
} from "../src/kernel/rust-server.js";
import { removeTemp, tempDir } from "./helpers/temp.js";

function sha256(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex");
}

function expectAtlasError(
  fn: () => unknown,
  expected: {
    code: string;
    message?: string;
    prefix?: string;
    nextAction?: string;
    details?: unknown;
  },
): void {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AtlasError, `expected AtlasError, got ${String(caught)}`);
  assert.equal(caught.code, expected.code);
  if (expected.message !== undefined) assert.equal(caught.message, expected.message);
  if (expected.prefix !== undefined)
    assert.ok(caught.message.startsWith(expected.prefix), caught.message);
  if (expected.nextAction !== undefined) assert.equal(caught.nextAction, expected.nextAction);
  if ("details" in expected) assert.deepEqual(caught.details, expected.details);
}

async function expectRejection(
  promise: Promise<unknown>,
  expected: { code: string; message?: string; nextAction?: string; details?: unknown },
): Promise<void> {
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
  if ("details" in expected) assert.deepEqual(caught.details, expected.details);
}

test("rustServerPath locates the platform binary and verifyBinaryManifest checks entries", () => {
  const suffix = process.platform === "win32" ? ".exe" : "";
  const expected = join(
    fileURLToPath(new URL("..", import.meta.url)),
    "src",
    "native",
    `${process.platform}-${process.arch}`,
    `atlas-server${suffix}`,
  );
  assert.equal(rustServerPath(), existsSync(expected) ? expected : undefined);
  const dir = tempDir("atlas-manifest");
  try {
    const content = Buffer.from("fake-binary-content");
    const binary = join(dir, "atlas-server.exe");
    const manifestPath = join(dir, "manifest.json");
    verifyBinaryManifest(join(dir, "missing-binary"));
    writeFileSync(binary, content);
    verifyBinaryManifest(binary);
    writeFileSync(manifestPath, "{ not json");
    expectAtlasError(() => verifyBinaryManifest(binary), {
      code: "E_INTERNAL",
      prefix: `cannot parse binary manifest ${manifestPath}: `,
      nextAction: "Reinstall abap-atlas or regenerate manifest.json.",
    });
    writeFileSync(manifestPath, JSON.stringify({ files: [] }));
    expectAtlasError(() => verifyBinaryManifest(binary), {
      code: "E_INTERNAL",
      message: `manifest.json in ${dir} does not list atlas-server.exe`,
      nextAction: "Reinstall abap-atlas or regenerate manifest.json.",
    });
    writeFileSync(
      manifestPath,
      JSON.stringify({
        files: [{ name: "atlas-server.exe", bytes: content.length + 5, sha256: sha256(content) }],
      }),
    );
    expectAtlasError(() => verifyBinaryManifest(binary), {
      code: "E_INTERNAL",
      message: `atlas-server.exe size mismatch (${content.length} bytes, manifest expects ${content.length + 5})`,
      nextAction: "Reinstall abap-atlas; the native binary appears truncated or modified.",
    });
    writeFileSync(
      manifestPath,
      JSON.stringify({
        files: [{ name: "atlas-server.exe", bytes: content.length, sha256: "0".repeat(64) }],
      }),
    );
    expectAtlasError(() => verifyBinaryManifest(binary), {
      code: "E_INTERNAL",
      message: "atlas-server.exe sha256 mismatch",
      nextAction: "Reinstall abap-atlas; the native binary failed integrity verification.",
    });
    writeFileSync(
      manifestPath,
      JSON.stringify({
        files: [{ name: "atlas-server.exe", bytes: content.length, sha256: sha256(content) }],
      }),
    );
    verifyBinaryManifest(binary);
    const pending = join(dir, "atlas-server.exe.pending");
    writeFileSync(pending, content);
    verifyBinaryManifest(pending);
  } finally {
    removeTemp(dir);
  }
});

test("toolTimeoutMs reads ABAP_ATLAS_TOOL_TIMEOUT_MS with defaults and clamping", () => {
  const cases: Array<[Record<string, string>, number]> = [
    [{}, 360_000],
    [{ ABAP_ATLAS_TOOL_TIMEOUT_MS: "5000" }, 5000],
    [{ ABAP_ATLAS_TOOL_TIMEOUT_MS: " 123.9 " }, 123],
    [{ ABAP_ATLAS_TOOL_TIMEOUT_MS: "0" }, 0],
    [{ ABAP_ATLAS_TOOL_TIMEOUT_MS: "1e3" }, 1000],
    [{ ABAP_ATLAS_TOOL_TIMEOUT_MS: "-1" }, 360_000],
    [{ ABAP_ATLAS_TOOL_TIMEOUT_MS: "abc" }, 360_000],
    [{ ABAP_ATLAS_TOOL_TIMEOUT_MS: "12ms" }, 360_000],
    [{ ABAP_ATLAS_TOOL_TIMEOUT_MS: "  " }, 360_000],
  ];
  for (const [env, expected] of cases) assert.equal(toolTimeoutMs(env), expected);
});

test("RustServer refuses missing or corrupt binaries without spawning and closes idempotently", async () => {
  const dir = tempDir("atlas-missing");
  try {
    const platform = `${process.platform}-${process.arch}`;
    const looked = [process.platform === "win32" ? "atlas-server.exe" : "atlas-server"];
    const server = new RustServer({ binaryPath: join(dir, "missing-atlas-server") });
    assert.equal(server.busy(), false);
    await expectRejection(server.ensureInitialized(), {
      code: "E_UNSUPPORTED",
      message: `the Rust server is not built for ${platform}`,
      nextAction:
        "Build native binaries for this platform or install a distribution carrying src/native/<platform>/.",
      details: { platform, looked },
    });
    await server.close();
    const binary = join(dir, "atlas-server.exe");
    writeFileSync(binary, "fake-binary-content");
    writeFileSync(
      join(dir, "manifest.json"),
      JSON.stringify({
        files: [{ name: "atlas-server.exe", bytes: 19, sha256: "0".repeat(64) }],
      }),
    );
    const corrupt = new RustServer({ binaryPath: binary });
    await expectRejection(corrupt.ensureInitialized(), {
      code: "E_INTERNAL",
      message: "atlas-server.exe sha256 mismatch",
      nextAction: "Reinstall abap-atlas; the native binary failed integrity verification.",
    });
    await corrupt.close();
  } finally {
    removeTemp(dir);
  }
  const idle = new RustServer();
  assert.equal(idle.busy(), false);
  await idle.close();
  await idle.close();
  assert.equal(idle.busy(), false);
});
