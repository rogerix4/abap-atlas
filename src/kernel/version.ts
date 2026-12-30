import { readFileSync } from "node:fs";

/**
 * The version this build reports in its MCP handshake (`initialize` -> `serverInfo.version`).
 *
 * Read from the package manifest rather than written into the source: the manifest is what a release
 * bumps and what the GitHub release tarball ships, so a second copy would drift the first time
 * nobody remembers it.
 *
 * The manifest is looked for beside the tree this file was compiled into and one level above it,
 * which covers a built `dist/` inside a package (`dist/kernel/version.js` -> `package.json`) as well
 * as a checkout run through `tsx` (`src/kernel/version.ts` -> `package.json`). A tree that carries
 * no manifest - a copy of `dist` alone - reports `0.0.0`, which is valid semver and reads as "no
 * version stamped" instead of inventing one.
 */
export function serverVersion(): string {
  // `dist/kernel/version.js` -> the package's own manifest; `node_modules/<pkg>/dist/kernel/` is one
  // level deeper, which the second candidate covers.
  for (const relative of ["../../package.json", "../../../package.json"]) {
    try {
      const manifest = JSON.parse(readFileSync(new URL(relative, import.meta.url), "utf8")) as {
        version?: unknown;
      };
      if (typeof manifest.version === "string" && manifest.version.trim().length > 0) {
        return manifest.version.trim();
      }
    } catch {
      // No manifest at this depth: try the next one, then answer the fallback below.
    }
  }
  return "0.0.0";
}
