import type { CorsConfig, HostConfig, InboundAuthConfig } from "../../src/core/config.js";

export interface HostConfigOptions {
  name?: string;
  logLevel?: string;
  transport?: "stdio" | "http";
  host?: string;
  port?: number;
  auth?: InboundAuthConfig;
  forwardBearer?: boolean;
  cors?: Partial<CorsConfig>;
  outputFormat?: "md" | "json";
  startSystems?: string[];
  systems?: Array<{ id: string; mode?: "dev" | "qas" | "prd"; endpointUrl?: string }>;
}

export function makeHostConfig(options: HostConfigOptions = {}): HostConfig {
  const systems = (options.systems ?? [{ id: "dev", endpointUrl: "http://127.0.0.1:1/sap" }]).map(
    (system) => ({
      id: system.id,
      mode: system.mode ?? "dev",
      endpointUrl: system.endpointUrl ?? "http://127.0.0.1:1/sap",
      auth: { type: "basic" as const },
    }),
  );
  const allowedOrigins = new Set<string>();
  const originSystems = new Map<string, string>();
  for (const system of systems) {
    const origin = new URL(system.endpointUrl).origin;
    allowedOrigins.add(origin);
    originSystems.set(origin, system.id);
  }
  const cors: CorsConfig = {
    allowedOrigins: options.cors?.allowedOrigins ?? [],
    allowCredentials: options.cors?.allowCredentials ?? false,
    maxAgeSeconds: options.cors?.maxAgeSeconds ?? 600,
  };
  return {
    server: {
      name: options.name ?? "abap-atlas",
      logLevel: options.logLevel ?? "error",
      transport: options.transport ?? "http",
      host: options.host ?? "127.0.0.1",
      port: options.port ?? 0,
      auth: options.auth ?? { mode: "none" },
      forwardBearer: options.forwardBearer ?? false,
      cors,
      output: { format: options.outputFormat ?? "json" },
    },
    startSystems: options.startSystems ?? [],
    systems,
    allowedOrigins,
    originSystems,
  };
}
