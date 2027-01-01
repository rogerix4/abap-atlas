import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { serverVersion } from "../src/kernel/version.js";
import { removeTemp, tempDir } from "./helpers/temp.js";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const versionSource = readFileSync(new URL("../src/kernel/version.ts", import.meta.url), "utf8");

function probeVersion(manifests: Record<string, unknown>): string {
  const base = tempDir("atlas-version");
  try {
    const tree = join(base, "a", "b");
    const kernel = join(tree, "pkg", "kernel");
    mkdirSync(kernel, { recursive: true });
    writeFileSync(join(kernel, "version.ts"), versionSource);
    for (const [dir, manifest] of Object.entries(manifests)) {
      writeFileSync(join(base, dir, "package.json"), JSON.stringify(manifest));
    }
    const probe = join(tree, "probe.ts");
    writeFileSync(
      probe,
      'import { serverVersion } from "./pkg/kernel/version.js";\nprocess.stdout.write(serverVersion());\n',
    );
    const result = spawnSync(process.execPath, ["--import", "tsx", probe], {
      cwd: repoRoot,
      encoding: "utf8",
      timeout: 15_000,
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  } finally {
    removeTemp(base);
  }
}

test("serverVersion reads package.json, prefers the nearest manifest and falls back to 0.0.0", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as { version: string };
  assert.equal(serverVersion(), manifest.version.trim());
  assert.match(serverVersion(), /^\d+\.\d+\.\d+$/);
  assert.equal(probeVersion({ "a/b": { version: " 1.2.3 " }, a: { version: "4.5.6" } }), "1.2.3");
  assert.equal(probeVersion({ a: { version: " 4.5.6 " }, "a/b": { version: "   " } }), "4.5.6");
  assert.equal(probeVersion({}), "0.0.0");
});
