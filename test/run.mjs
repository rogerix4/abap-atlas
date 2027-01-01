#!/usr/bin/env node
/**
 * Offline test runner for the Node host.
 *
 * Discovers `test/**\/*.test.ts` explicitly (no shell glob) and runs them with Node's built-in test
 * runner and the existing `tsx` devDependency. The TAP reporter keeps console output ASCII-only on
 * Windows consoles. No test writes into the repository; each test uses `os.tmpdir()` and loopback
 * port 0 listeners and cleans them up.
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);

function discover(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...discover(full));
    else if (entry.name.endsWith(".test.ts")) files.push(full);
  }
  return files;
}

const files = discover(join(root, "test"))
  .map((file) => relative(root, file))
  .sort();

if (files.length === 0) {
  process.stderr.write("no test files found under test/**/*.test.ts\n");
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  ["--import", "tsx", "--test", "--test-reporter=tap", ...files],
  {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  },
);

if (result.error) {
  process.stderr.write(`test runner failed to start: ${result.error.message}\n`);
  process.exit(1);
}

process.exit(result.status ?? 1);
