import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { removeTemp, tempDir } from "./helpers/temp.js";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const entry = join(repoRoot, "src", "index.ts");

interface CliResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function runCli(args: string[]): Promise<CliResult> {
  const env = { ...process.env };
  delete env["ABAP_ATLAS_CONFIG"];
  delete env["ABAP_ATLAS_LOG_LEVEL"];
  delete env["CI"];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", entry, ...args], {
      cwd: repoRoot,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`CLI timed out: ${args.join(" ")}`));
    }, 20_000);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("close", (status) => {
      clearTimeout(timer);
      resolve({ status, stdout, stderr });
    });
  });
}

test("CLI refuses help, version, unknown commands and missing flag values", async () => {
  const cases: Array<[string[], string]> = [
    [["--help"], "unsupported command: --help"],
    [["help"], "unsupported command: help"],
    [["-h"], "unsupported command: -h"],
    [["--version"], "unsupported command: --version"],
    [["-V"], "unsupported command: -V"],
    [["bogus"], "unsupported command: bogus"],
    [["--config"], "--config needs a path"],
    [["--config="], "--config needs a path"],
    [["--system"], "--system needs a system id"],
    [["--system="], "--system needs a system id"],
  ];
  const results = await Promise.all(cases.map(([args]) => runCli(args)));
  results.forEach((result, index) => {
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, `abap-atlas: ${cases[index]![1]}\n`);
  });
});

test("CLI reports configuration failures and unknown --system before starting the native server", async () => {
  const dir = tempDir("atlas-cli");
  try {
    const missingPath = join(dir, "missing.jsonc");
    const invalidPath = join(dir, "invalid.jsonc");
    writeFileSync(invalidPath, "{ oops");
    const validPath = join(dir, "valid.jsonc");
    writeFileSync(
      validPath,
      JSON.stringify({
        systems: [
          {
            id: "dev",
            endpoint: { url: "https://dev.example:44300/sap/bc/adt" },
            auth: { type: "basic" },
          },
        ],
      }),
    );
    const [serveMissing, doctorMissing, serveInvalid, serveUnknown] = await Promise.all([
      runCli(["--config", missingPath]),
      runCli(["doctor", "--config", missingPath]),
      runCli(["--config", invalidPath]),
      runCli(["--config", validPath, "--system", "ghost"]),
    ]);
    for (const result of [serveMissing, doctorMissing]) {
      assert.equal(result.status, 1);
      assert.equal(result.stdout, "");
      assert.equal(result.stderr, `abap-atlas: cannot read configuration ${missingPath}\n`);
    }
    assert.equal(serveInvalid.status, 1);
    assert.equal(serveInvalid.stdout, "");
    assert.ok(
      serveInvalid.stderr.startsWith(
        `abap-atlas: configuration ${invalidPath} is not valid JSON: `,
      ),
      serveInvalid.stderr,
    );
    assert.ok(serveInvalid.stderr.endsWith("\n"));
    assert.equal(serveUnknown.status, 1);
    assert.equal(serveUnknown.stdout, "");
    assert.equal(
      serveUnknown.stderr,
      `abap-atlas: --system "ghost" is not a configured system in ${validPath}\n`,
    );
  } finally {
    removeTemp(dir);
  }
});
