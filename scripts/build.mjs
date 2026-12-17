/**
 * Builds `dist` in place, then mirrors the non-TypeScript assets `src` holds into it.
 *
 * `tsc --outDir dist` overwrites what it compiles and leaves everything else alone, so a client that
 * is running never sees a missing module mid-build: the files it imports are replaced, not deleted
 * and re-created. The earlier draft compiled into `dist.tmp` and swapped the directory afterwards;
 * that kept `dist` whole but left a second tree on disk and made every build a directory rename,
 * which Windows refuses while the outgoing server still holds a file. Building in place is one step,
 * and the only cost is that a module whose source was **deleted** stays in `dist` until it is removed
 * by hand.
 *
 * The asset copy lives here because it has exactly one caller. `src/native` is copied, never
 * built: this script runs no cargo, and a tree without a Rust server still compiles and packages -
 * the copy is skipped when the directory is absent. `src/native` holds the compiled native
 * binaries (one directory per platform).
 *
 * Plain JavaScript: it runs after `tsc` on every build and booting `tsx` for it would cost seconds.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const SRC = join(ROOT, "src");
const DIST = join(ROOT, "dist");

/** Asset directories under `src` that belong in `dist`. */
// `native` holds the compiled server, one directory per platform: one package can carry several, and
// the loader picks the running host's. It is copied rather than compiled, like `abap`.
const ASSETS = ["native"];

// The two trees the swap-based build used. Both are leftovers now, and a build that leaves them in
// place invites a reader (or a script) to run the wrong copy.
rmSync(join(ROOT, "dist.tmp"), { recursive: true, force: true });
rmSync(join(ROOT, "dist.previous"), { recursive: true, force: true });

// `tsc` writes next to what is already there and never removes a file whose source is gone, so a
// deleted module would keep answering from `dist` long after the repository stopped carrying it.
// The tree is rebuilt from scratch instead: a failed compile leaves it incomplete, which is loud,
// where a stale file is silent.
try {
  rmSync(DIST, { recursive: true, force: true });
} catch (error) {
  const code = error && typeof error === "object" ? error.code : undefined;
  if (code !== "EPERM" && code !== "EBUSY") throw error;
}

execFileSync(
  process.execPath,
  [join(ROOT, "node_modules", "typescript", "bin", "tsc"), "--outDir", DIST],
  {
    cwd: ROOT,
    stdio: "inherit",
  },
);

/** Files below a directory, so the log counts what was copied rather than its top-level entries. */
const countFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).reduce(
    (total, entry) => total + (entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1),
    0,
  );

/**
 * Removes what `dest` holds and `src` does not, so the copy is the source rather than a history of
 * it.
 *
 * `rmSync(DIST)` above normally makes this unnecessary, but it is skipped when a client is running
 * from `dist` (`EPERM`/`EBUSY`), and then a binary this repository dropped - a working copy renamed
 * or deleted by hand - would stay in `dist` and be launched in preference to the published one. A
 * file that cannot be removed is named: it is still being executed by a process the caller owns.
 */
const pruneTree = (src, dest) => {
  if (!existsSync(dest)) return;
  const keep = new Set(readdirSync(src));
  for (const entry of readdirSync(dest)) {
    const to = join(dest, entry);
    if (keep.has(entry)) {
      const from = join(src, entry);
      if (statSync(from).isDirectory() && statSync(to).isDirectory()) pruneTree(from, to);
      continue;
    }
    try {
      rmSync(to, { recursive: true, force: true });
    } catch (error) {
      const code = error && typeof error === "object" ? error.code : undefined;
      console.warn(
        `warning: could not remove ${to} (${code}); it is no longer in src/native, and a running process still holds it - restart that process and build again`,
      );
    }
  }
};

const copyTree = (src, dest) => {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
      continue;
    }
    try {
      cpSync(from, to, { force: true });
      // A pending copy left by an earlier locked build is stale now that the target was written.
      rmSync(`${to}.pending`, { force: true });
    } catch (error) {
      const code = error && typeof error === "object" ? error.code : undefined;
      if (code !== "EPERM" && code !== "EBUSY" && code !== "EPIPE" && code !== "EIO") throw error;
      // The target is being executed by a process the caller owns. Keep the new binary beside it so
      // the next launch picks it up: the host swaps `<name>.pending` in, or runs it directly when
      // the outgoing process still holds the image. Without this a rebuild would be needed after
      // every restart, because the locked copy would simply stay in place.
      const pending = `${to}.pending`;
      try {
        cpSync(from, pending, { force: true });
        console.warn(
          `warning: could not overwrite locked asset ${to} (${code}); wrote ${pending} - it is used on the next launch`,
        );
      } catch (pendingError) {
        console.warn(
          `warning: could not overwrite locked asset ${to} (${code}) nor write ${pending}: ${pendingError && typeof pendingError === "object" ? pendingError.message : pendingError}`,
        );
      }
    }
  }
};

let copied = 0;
for (const name of ASSETS) {
  const from = join(SRC, name);
  if (!existsSync(from)) continue;
  pruneTree(from, join(DIST, name));
  copyTree(from, join(DIST, name));
  copied += countFiles(from);
}

if (!existsSync(join(SRC, "native"))) {
  console.log("src/native holds no Rust server: dist carries the TypeScript tree only");
}

console.log(`copied ${copied} asset file(s) into ${DIST}`);
console.log("dist is complete");
