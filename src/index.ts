#!/usr/bin/env node
/**
 * The one entry.
 *
 * The host is generic: it loads the configuration, speaks MCP and hands every tool call to the native
 * server beside it. What a deployment offers is decided there, not here, so this file has no notion of
 * which build it belongs to and nothing about it changes between deployments.
 */
import { run } from "./cli.js";

run()
  .then((code) => {
    if (code !== undefined) process.exit(code);
  })
  .catch((error: unknown) => {
    process.stderr.write(
      `abap-atlas: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
    );
    process.exit(1);
  });
