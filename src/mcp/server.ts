/**
 * Thin MCP server adapter.
 *
 * The native Rust server owns the entire tool catalogue, resources, prompts, SAP protocol, policy
 * gates, and execution. This file binds the MCP transport (stdio or Streamable HTTP) to a
 * `RustServer` instance.
 */
import { McpServer } from "@modelcontextprotocol/server";

import { attachLogSink, notificationLevel } from "../kernel/log.js";
import type { RustServer } from "../kernel/rust-server.js";
import { serverVersion } from "../kernel/version.js";

interface ServerContext {
  serverName: string;
  rust: RustServer;
}

export function createServer(context: ServerContext): McpServer {
  const { serverName, rust } = context;
  const server = new McpServer(
    { name: serverName, version: serverVersion() },
    {
      capabilities: {
        logging: {},
        tools: { listChanged: true },
        resources: { listChanged: true },
        prompts: { listChanged: true },
      },
    },
  );

  server.server.oninitialized = () => {
    attachLogSink((level, text) => {
      void server
        .sendLoggingMessage({ level: notificationLevel(level), logger: serverName, data: text })
        .catch(() => undefined);
    });
  };

  const protocol = server.server as unknown as {
    setRequestHandler(
      method: string,
      handler: (request: { params?: Record<string, unknown> }) => Promise<unknown>,
    ): void;
  };

  protocol.setRequestHandler("tools/list", async () => ({
    tools: await rust.toolList(),
  }));

  protocol.setRequestHandler("tools/call", async (request) => {
    const name = request.params?.["name"];
    if (typeof name !== "string" || name.length === 0) {
      throw new Error("tools/call needs params.name");
    }
    return rust.callTool(name, request.params?.["arguments"] ?? {});
  });

  protocol.setRequestHandler("resources/list", async () => rust.resourcesList());

  protocol.setRequestHandler("resources/templates/list", async () => rust.resourceTemplatesList());

  protocol.setRequestHandler("resources/read", async (request) => {
    const uri = request.params?.["uri"];
    if (typeof uri !== "string" || uri.length === 0) {
      throw new Error("resources/read needs params.uri");
    }
    return rust.readResource(uri);
  });

  protocol.setRequestHandler("prompts/list", async () => rust.promptsList());

  protocol.setRequestHandler("prompts/get", async (request) => {
    const name = request.params?.["name"];
    if (typeof name !== "string" || name.length === 0) {
      throw new Error("prompts/get needs params.name");
    }
    return rust.getPrompt(name, request.params?.["arguments"]);
  });

  return server;
}
