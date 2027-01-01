/**
 * The `CoreBackend` adapter over the published native Rust server.
 *
 * It keeps the exact `RustServer` options and lifecycle: configuration path, system override,
 * forwarded bearer, outbound host HTTP allowlist and browser launcher all behave as before. The
 * backend layer exists so the host depends on the contract rather than on this implementation.
 */
import type { CoreBackend } from "../kernel/core-contract.js";
import { RustServer, type RustServerOptions } from "../kernel/rust-server.js";

export type RustCoreBackendOptions = RustServerOptions;

export class RustCoreBackend extends RustServer implements CoreBackend {
  constructor(options: RustCoreBackendOptions = {}) {
    super(options);
  }
}
