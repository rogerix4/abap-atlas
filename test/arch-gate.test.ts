import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { removeTemp, tempDir } from "./helpers/temp.js";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const gatePath = join(repoRoot, "gates", "arch-gate.ts");

interface GateResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function runGate(args: string[] = []): GateResult {
  const result = spawnSync(process.execPath, ["--import", "tsx", gatePath, ...args], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function writeSource(root: string, relative: string, content: string): void {
  const full = join(root, relative);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

test("architecture gate passes on the current source tree", () => {
  const result = runGate();
  assert.equal(result.status, 0);
  assert.equal(result.stderr, "");
  assert.match(result.stdout, /^architecture gate: ok \(\d+ modules, \d+ with imports\)\n$/);
  assert.match(result.stdout, /^[\x00-\x7F]*$/);
});

test("architecture gate reports disallowed layer edges and file cycles", () => {
  const invalid = tempDir("atlas-gate-invalid");
  const cycle = tempDir("atlas-gate-cycle");
  try {
    const invalidRoot = join(invalid, "src");
    writeSource(invalidRoot, "mcp/x.ts", "export const x = 1;\n");
    writeSource(
      invalidRoot,
      "engine/e.ts",
      'import { x } from "../mcp/x.js";\nexport const e = x;\n',
    );
    writeSource(
      invalidRoot,
      "backend/b.ts",
      'import { e } from "../engine/e.js";\nexport const b = e;\n',
    );
    writeSource(
      invalidRoot,
      "core/c.ts",
      'import { b } from "../backend/b.js";\nexport const c = b;\n',
    );
    writeSource(
      invalidRoot,
      "kernel/k.ts",
      'import { x } from "../mcp/x.js";\nexport const k = x;\n',
    );
    const denied = runGate([invalidRoot]);
    assert.equal(denied.status, 1);
    assert.equal(denied.stdout, "");
    assert.match(denied.stderr, /kernel must stay below every layer/);
    assert.match(denied.stderr, /core may import only core, kernel/);
    assert.match(denied.stderr, /engine may import only engine, kernel/);
    assert.match(denied.stderr, /\narchitecture gate: 3 problem\(s\)\n$/);
    assert.match(denied.stderr, /^[\x00-\x7F]*$/);

    const cycleRoot = join(cycle, "src");
    writeSource(cycleRoot, "mcp/a.ts", 'import { b } from "./b.js";\nexport const a = b;\n');
    writeSource(cycleRoot, "mcp/b.ts", 'import { a } from "./a.js";\nexport const b = a;\n');
    const loop = runGate([cycleRoot]);
    assert.equal(loop.status, 1);
    assert.equal(loop.stdout, "");
    assert.match(loop.stderr, /cycle: /);
    assert.match(loop.stderr, /\narchitecture gate: 1 problem\(s\)\n$/);
    assert.match(loop.stderr, /^[\x00-\x7F]*$/);
  } finally {
    removeTemp(invalid, cycle);
  }
});
