import type { RustCoreBackendOptions } from "../../src/backend/rust-backend.js";
import type {
  CoreBackend,
  DoctorReport,
  InitializeInfo,
  SecretResult,
  ToolResult,
} from "../../src/kernel/core-contract.js";

export interface FakeBackendBehavior {
  init?: InitializeInfo | undefined;
  tools?: unknown[];
  callResult?: ToolResult;
  doctorReport?: DoctorReport;
  secretResult?: SecretResult;
  closeError?: Error;
}

/** An offline CoreBackend that records every call and lets a test drive its state. */
export class FakeCoreBackend implements CoreBackend {
  readonly options: RustCoreBackendOptions | undefined;
  readonly calls: Array<{ method: string; args: unknown[] }> = [];
  busyValue = false;
  closeCount = 0;
  closeError: Error | undefined;
  initResult: InitializeInfo | undefined;
  tools: unknown[];
  callResult: ToolResult;
  doctorReport: DoctorReport;
  secretResult: SecretResult;

  constructor(options?: RustCoreBackendOptions, behavior: FakeBackendBehavior = {}) {
    this.options = options;
    this.initResult = behavior.init;
    this.tools = behavior.tools ?? [];
    this.callResult = behavior.callResult ?? { content: [] };
    this.doctorReport = behavior.doctorReport ?? { ok: true, systems: [] };
    this.secretResult = behavior.secretResult ?? { exitCode: 0, output: "" };
    this.closeError = behavior.closeError;
  }

  private record(method: string, args: unknown[]): void {
    this.calls.push({ method, args });
  }
  async ensureInitialized(): Promise<InitializeInfo | undefined> {
    this.record("ensureInitialized", []);
    return this.initResult;
  }
  async toolList(): Promise<unknown[]> {
    this.record("toolList", []);
    return this.tools;
  }
  async callTool(name: string, argumentsValue: unknown): Promise<ToolResult> {
    this.record("callTool", [name, argumentsValue]);
    return this.callResult;
  }
  async resourcesList(): Promise<unknown> {
    this.record("resourcesList", []);
    return { resources: [] };
  }
  async resourceTemplatesList(): Promise<unknown> {
    this.record("resourceTemplatesList", []);
    return { resourceTemplates: [] };
  }
  async readResource(uri: string): Promise<unknown> {
    this.record("readResource", [uri]);
    return { contents: [] };
  }
  async promptsList(): Promise<unknown> {
    this.record("promptsList", []);
    return { prompts: [] };
  }
  async getPrompt(name: string, args?: unknown): Promise<unknown> {
    this.record("getPrompt", [name, args]);
    return { messages: [] };
  }
  async doctor(): Promise<DoctorReport> {
    this.record("doctor", []);
    return this.doctorReport;
  }
  async secret(args: string[], secretInput?: string): Promise<SecretResult> {
    this.record("secret", [args, secretInput]);
    return this.secretResult;
  }
  busy(): boolean {
    return this.busyValue;
  }
  async close(): Promise<void> {
    this.closeCount += 1;
    this.record("close", []);
    if (this.closeError) throw this.closeError;
  }
}
