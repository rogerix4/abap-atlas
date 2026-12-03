/**
 * Verifies that `manifest.json` describes the published native binary beside it.
 *
 * The manifest is **written by the build that produces the binary** and travels with it, so this
 * repository never re-derives one: a second writer would mean two documents claiming different
 * digests for the same file. What this script does is the check the release needs - the digest in
 * `manifest.json` is the digest of the file that is about to be packaged.
 *
 * The host does the same check at run time (`src/kernel/rust-server.ts` compares byte length and
 * SHA-256). Doing it here as well means a mismatch fails at build and release time instead of on a
 * user's machine.
 *
 * Usage:
 *
 *     node scripts/manifest.mjs --platform <platform> --directory <dir>
 *
 * The directory must carry exactly one `atlas-server.single[.exe]` and a `manifest.json` that lists
 * it. `atlas-server.full[.exe]` is a working copy: it is ignored here and is never published.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLISHED = /^atlas-server\.single(\.exe)?$/;

const valueOf = (flag) => {
  const index = process.argv.indexOf(flag);
  return index < 0 ? undefined : process.argv[index + 1];
};

const fail = (message) => {
  console.error(`manifest: ${message}`);
  process.exit(1);
};

const platform = valueOf("--platform");
const directory = valueOf("--directory");
if (!platform) fail("--platform is required, e.g. --platform win32-x64");
if (!directory) fail("--directory is required, e.g. --directory src/native/win32-x64");

const absolute = resolve(ROOT, directory);
if (!existsSync(absolute)) fail(`the directory does not exist: ${absolute}`);

const published = readdirSync(absolute).filter((name) => PUBLISHED.test(name));
if (published.length === 0) {
  fail(
    `${absolute} carries no atlas-server.single; ` +
      "install a build of the published profile for this platform and run this check again",
  );
}
if (published.length > 1) {
  fail(`${absolute} carries more than one published binary: ${published.join(", ")}`);
}

const manifestPath = join(absolute, "manifest.json");
if (!existsSync(manifestPath)) {
  fail(
    `${manifestPath} is missing; the manifest is written by the build that produces the binary ` +
      "and has to arrive with it",
  );
}

let manifest;
try {
  manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
} catch (error) {
  fail(`cannot parse ${manifestPath}: ${error.message}`);
}

if (manifest.platform !== platform) {
  fail(`${manifestPath} is for platform ${manifest.platform}, not ${platform}`);
}

const name = published[0];
const entry = (manifest.files ?? []).find((item) => item?.name === name);
if (!entry) {
  fail(`${manifestPath} does not list ${name}`);
}
if ((manifest.files ?? []).some((item) => /\.full(\.exe)?$/.test(item?.name ?? ""))) {
  fail(`${manifestPath} lists a working copy; only the published binary belongs in it`);
}

const file = join(absolute, name);
const bytes = statSync(file).size;
if (bytes !== entry.bytes) {
  fail(`${name} is ${bytes} bytes, ${manifestPath} expects ${entry.bytes}`);
}

const sha256 = createHash("sha256").update(readFileSync(file)).digest("hex");
if (sha256 !== entry.sha256) {
  fail(`${name} sha256 is ${sha256}, ${manifestPath} expects ${entry.sha256}`);
}

console.log(`manifest: ${platform} ${name} ${bytes} bytes sha256 ${sha256.slice(0, 12)}… verified`);
