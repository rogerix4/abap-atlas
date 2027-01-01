import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function tempDir(prefix = "abap-atlas-test"): string {
  return mkdtempSync(join(tmpdir(), `${prefix}-`));
}

export function removeTemp(...paths: Array<string | undefined>): void {
  for (const path of paths) if (path) rmSync(path, { recursive: true, force: true });
}

export async function withEnv<T>(
  changes: Record<string, string | undefined>,
  fn: () => Promise<T> | T,
): Promise<T> {
  const saved = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(changes)) {
    saved.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function capture(chunks: string[]): () => void {
  const original = process.stderr.write;
  process.stderr.write = ((chunk: string | Uint8Array) => {
    chunks.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8"));
    return true;
  }) as typeof process.stderr.write;
  return () => {
    process.stderr.write = original;
  };
}

export function captureStderr<T>(fn: () => T): { result: T; output: string } {
  const chunks: string[] = [];
  const restore = capture(chunks);
  try {
    return { result: fn(), output: chunks.join("") };
  } finally {
    restore();
  }
}

export async function captureStderrAsync<T>(
  fn: () => Promise<T>,
): Promise<{ result: T; output: string }> {
  const chunks: string[] = [];
  const restore = capture(chunks);
  try {
    return { result: await fn(), output: chunks.join("") };
  } finally {
    restore();
  }
}

export async function waitFor<T>(
  check: () => T | undefined | false | null,
  timeoutMs = 2000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = check();
    if (value) return value;
    if (Date.now() > deadline) throw new Error("waitFor timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}
