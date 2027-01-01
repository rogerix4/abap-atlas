import type { RustServer } from "../../src/kernel/rust-server.js";

export interface FakeRustOptions {
  ensureInitializedResult?: unknown;
  tools?: unknown[];
  callResult?: unknown;
  resources?: unknown;
  resourceTemplates?: unknown;
  readResult?: unknown;
  prompts?: unknown;
  promptResult?: unknown;
}

export interface FakeRust {
  rust: RustServer;
  calls: Array<{ method: string; args: unknown[] }>;
}

export function makeFakeRust(options: FakeRustOptions = {}): FakeRust {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const record = (method: string, args: unknown[]): void => {
    calls.push({ method, args });
  };
  const initResult = Object.prototype.hasOwnProperty.call(options, "ensureInitializedResult")
    ? options.ensureInitializedResult
    : { instructions: "Use adt_help first." };
  const fake = {
    async ensureInitialized() {
      record("ensureInitialized", []);
      return initResult;
    },
    async toolList() {
      record("toolList", []);
      return options.tools ?? [];
    },
    async callTool(name: string, args: unknown) {
      record("callTool", [name, args]);
      return options.callResult ?? { content: [{ type: "text", text: "ok" }] };
    },
    async resourcesList() {
      record("resourcesList", []);
      return options.resources ?? { resources: [] };
    },
    async resourceTemplatesList() {
      record("resourceTemplatesList", []);
      return options.resourceTemplates ?? { resourceTemplates: [] };
    },
    async readResource(uri: string) {
      record("readResource", [uri]);
      return options.readResult ?? { contents: [{ uri, text: "x" }] };
    },
    async promptsList() {
      record("promptsList", []);
      return options.prompts ?? { prompts: [] };
    },
    async getPrompt(name: string, args: unknown) {
      record("getPrompt", [name, args]);
      return options.promptResult ?? { messages: [] };
    },
  };
  return { rust: fake as unknown as RustServer, calls };
}
