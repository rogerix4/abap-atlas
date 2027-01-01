/**
 * The protocol-neutral seam between the host and the core that answers it.
 *
 * Today the only implementation drives the native Rust binary through `RustServer`; a future
 * in-process TypeScript core implements this same surface. Nothing here mentions JSON-RPC frames,
 * child processes or binary paths: these are the operations and DTOs the host composes.
 */

/** One content block in a tool answer, as the MCP layer passes it through. */
export interface ToolContentBlock {
  type: string;
  [key: string]: unknown;
}

/** One tool answer in the shape the MCP layer takes. */
export interface ToolResult {
  content: ToolContentBlock[];
  structuredContent?: unknown;
  isError?: boolean;
}

/** The initialize result the host reads; only `instructions` is consumed today. */
export interface InitializeInfo {
  instructions?: string;
}

/** One system's connectivity error inside a doctor report. */
export interface DoctorSystemError {
  code?: string;
  message?: string;
  nextAction?: string;
}

/** One system's answer inside a doctor report. */
export interface DoctorSystemReport {
  id: string;
  mode: string;
  client: string;
  policySummary: string;
  ok: boolean;
  csrfPrefix?: string;
  collections?: number;
  journal?: string | null;
  backups?: string | null;
  error?: string | DoctorSystemError;
}

/** The `doctor` command's report. */
export interface DoctorReport {
  primarySystem?: string;
  ok: boolean;
  systems: DoctorSystemReport[];
}

/** The `secret` command's result. */
export interface SecretResult {
  exitCode: number;
  output: string;
}

/**
 * The MCP runtime surface: tools, resources, prompts and lifecycle.
 *
 * Method names match the existing `RustServer` surface so the current MCP adapter and its fakes
 * keep their exact calls; each maps one-to-one to a protocol operation.
 */
export interface ToolRuntime {
  ensureInitialized(): Promise<InitializeInfo | undefined>;
  toolList(): Promise<unknown[]>;
  callTool(name: string, argumentsValue: unknown): Promise<ToolResult>;
  resourcesList(): Promise<unknown>;
  resourceTemplatesList(): Promise<unknown>;
  readResource(uri: string): Promise<unknown>;
  promptsList(): Promise<unknown>;
  getPrompt(name: string, args?: unknown): Promise<unknown>;
  busy(): boolean;
  close(): Promise<void>;
}

/** Maintenance commands answered by the backend's own core. */
export interface CoreAdmin {
  doctor(): Promise<DoctorReport>;
  secret(args: string[], secretInput?: string): Promise<SecretResult>;
}

/** Everything the host needs from one core implementation. */
export interface CoreBackend extends ToolRuntime, CoreAdmin {}
