import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { AtlasError } from "./errors.js";

const HERE = dirname(fileURLToPath(import.meta.url));

interface ManifestFileEntry {
  name: string;
  bytes: number;
  sha256: string;
}

interface BinaryManifest {
  schema?: number;
  platform?: string;
  files?: ManifestFileEntry[];
}

export interface NativeBinaryOptions {
  /** Directory carrying one subdirectory per platform; defaults to `native/` beside `kernel/`. */
  baseDir?: string;
  /** Platform directory name; defaults to `${process.platform}-${process.arch}`. */
  platform?: string;
  /** Executable names tried in order; defaults to `atlas-server[.exe]` for the platform. */
  names?: readonly string[];
}

/**
 * Locates, swaps and verifies the native server binary for one platform.
 *
 * `native/<platform>/` carries `atlas-server[.exe]` and `manifest.json`. A `.pending` copy left by a
 * build beside a running binary is swapped in on the next resolve, or used directly when the old
 * process still holds the image. When `manifest.json` exists beside the binary, its byte length and
 * SHA-256 are verified before spawning.
 */
export class NativeBinary {
  private readonly baseDir: string;
  private readonly platform: string;
  private readonly names: readonly string[];

  constructor(options: NativeBinaryOptions = {}) {
    this.baseDir = options.baseDir ?? join(HERE, "..", "native");
    this.platform = options.platform ?? `${process.platform}-${process.arch}`;
    const suffix = this.platform.startsWith("win32") ? ".exe" : "";
    this.names = options.names ?? [`atlas-server${suffix}`];
  }

  /** The server this host would start, or `undefined` when this platform has no build. */
  path(): string | undefined {
    const directory = join(this.baseDir, this.platform);
    for (const name of this.names) {
      const candidate = join(directory, name);
      const pending = `${candidate}.pending`;
      // A build that ran while the previous server still held the image leaves the new binary beside
      // the locked one. Swap it in when the old process is gone; when it is not, launch the pending
      // copy directly, so one restart is enough instead of a rebuild after the process exits.
      if (existsSync(pending)) {
        try {
          renameSync(pending, candidate);
          return candidate;
        } catch {
          return pending;
        }
      }
      if (existsSync(candidate)) return candidate;
    }
    return undefined;
  }

  /** Verifies `atlas-server[.exe]` against `manifest.json` when present beside the binary. */
  verify(binaryFile: string): void {
    // A pending copy carries the same manifest entry as the file it replaces: the suffix is a build
    // detail, not a second binary.
    const name = basename(binaryFile).replace(/\.pending$/, "");
    const manifestPath = join(dirname(binaryFile), "manifest.json");
    if (!existsSync(manifestPath)) return;

    let manifest: BinaryManifest;
    try {
      manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as BinaryManifest;
    } catch (error) {
      throw new AtlasError(
        "E_INTERNAL",
        `cannot parse binary manifest ${manifestPath}: ${(error as Error).message}`,
        "Reinstall abap-atlas or regenerate manifest.json.",
      );
    }
    const entry = manifest.files?.find((item) => item.name === name);
    if (!entry) {
      throw new AtlasError(
        "E_INTERNAL",
        `manifest.json in ${dirname(binaryFile)} does not list ${name}`,
        "Reinstall abap-atlas or regenerate manifest.json.",
      );
    }
    const size = statSync(binaryFile).size;
    if (size !== entry.bytes) {
      throw new AtlasError(
        "E_INTERNAL",
        `${name} size mismatch (${size} bytes, manifest expects ${entry.bytes})`,
        "Reinstall abap-atlas; the native binary appears truncated or modified.",
      );
    }
    const digest = createHash("sha256").update(readFileSync(binaryFile)).digest("hex");
    if (digest !== entry.sha256) {
      throw new AtlasError(
        "E_INTERNAL",
        `${name} sha256 mismatch`,
        "Reinstall abap-atlas; the native binary failed integrity verification.",
      );
    }
  }

  /** Resolves the executable to launch and verifies its manifest before any spawn. */
  resolve(explicitPath?: string): string {
    const file = explicitPath ?? this.path();
    if (!file || !existsSync(file)) throw this.unavailable();
    this.verify(file);
    return file;
  }

  private unavailable(): AtlasError {
    return new AtlasError(
      "E_UNSUPPORTED",
      `the Rust server is not built for ${this.platform}`,
      "Build native binaries for this platform or install a distribution carrying src/native/<platform>/.",
      { platform: this.platform, looked: this.names },
    );
  }
}
