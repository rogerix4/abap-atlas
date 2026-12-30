import {
  Agent as HttpAgent,
  request as httpRequest,
  validateHeaderName,
  validateHeaderValue,
} from "node:http";
import { Agent as HttpsAgent, request as httpsRequest } from "node:https";
import type { TLSSocket } from "node:tls";

const httpAgent = new HttpAgent({ keepAlive: true });
const httpsAgent = new HttpsAgent({ keepAlive: true });
const methods = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]);
const managedHeaders = new Set(["host", "connection", "content-length", "transfer-encoding"]);
const maxBodyBytes = 64 * 1024 * 1024;

interface HostHttpRequest {
  url: string;
  method: string;
  headers: ReadonlyArray<readonly [string, string]>;
  body: Uint8Array;
  timeoutMs: number;
  maxResponseBytes: number;
}

interface HostHttpResponse {
  status: number;
  headers: Array<[string, string]>;
  body: Buffer;
}

export class HostHttpError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly outcomeUnknown: boolean,
  ) {
    super(message);
    this.name = "HostHttpError";
  }
}

function invalid(message: string): HostHttpError {
  return new HostHttpError("ADT_INVALID_REQUEST", message, false);
}

function prepare(
  input: HostHttpRequest,
  allowedOrigins: ReadonlySet<string>,
): { url: URL; headers: Record<string, string> } {
  let url: URL;
  try {
    url = new URL(input.url);
  } catch {
    throw invalid("request URL is invalid");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username !== "" ||
    url.password !== "" ||
    url.hash !== "" ||
    !allowedOrigins.has(url.origin)
  ) {
    throw invalid("request URL is outside the configured origins");
  }
  if (!methods.has(input.method)) throw invalid("request method is not supported");
  if (
    !Number.isSafeInteger(input.timeoutMs) ||
    input.timeoutMs < 1 ||
    input.timeoutMs > 3_600_000
  ) {
    throw invalid("request timeout is outside the supported range");
  }
  if (
    !Number.isSafeInteger(input.maxResponseBytes) ||
    input.maxResponseBytes < 0 ||
    input.maxResponseBytes > maxBodyBytes ||
    input.body.byteLength > maxBodyBytes
  ) {
    throw invalid("request or response size exceeds the supported range");
  }

  const headers: Record<string, string> = Object.create(null) as Record<string, string>;
  const seen = new Set<string>();
  for (const [name, value] of input.headers) {
    const lower = name.toLowerCase();
    if (managedHeaders.has(lower) || seen.has(lower))
      throw invalid("request header is not allowed");
    try {
      validateHeaderName(name);
      validateHeaderValue(name, value);
    } catch {
      throw invalid("request header is invalid");
    }
    seen.add(lower);
    headers[name] = value;
  }
  if (input.body.byteLength > 0) headers["Content-Length"] = String(input.body.byteLength);
  return { url, headers };
}

/**
 * The address an answer may carry: the scheme and port, never the host the configuration names.
 *
 * A host name or IP says where a customer's system lives, and an error travels into a model's
 * context and a log file, so it is written as the configuration already writes it elsewhere:
 * `https://<host>:44300`.
 */
function redactedAddress(url: URL): string {
  const port = url.port === "" ? "" : `:${url.port}`;
  return `${url.protocol}//<host>${port}`;
}

/** One line for what happened, instead of the sentence libuv built for a log file. */
function shortReason(error: NodeJS.ErrnoException, tlsFailure: boolean): string {
  if (tlsFailure) return "TLS handshake failed";
  switch (error.code ?? "") {
    case "ENOTFOUND":
    case "EAI_AGAIN":
    case "EAI_FAIL":
    case "EAI_NODATA":
      return "DNS lookup failed";
    case "ECONNREFUSED":
      return "connection refused";
    case "EHOSTUNREACH":
    case "ENETUNREACH":
    case "ENETDOWN":
    case "EHOSTDOWN":
      return "no route";
    case "ETIMEDOUT":
      return "timed out";
    case "ECONNRESET":
    case "ECONNABORTED":
    case "EPIPE":
      return "connection reset";
    default:
      return error.code ?? "request failed";
  }
}

export async function sendHostHttp(
  input: HostHttpRequest,
  allowedOrigins: ReadonlySet<string>,
  originSystems?: ReadonlyMap<string, string>,
): Promise<HostHttpResponse> {
  const { url, headers } = prepare(input, allowedOrigins);
  // The system this origin belongs to, so a failure answers "which system" and not only "which host".
  const systemId = originSystems?.get(url.origin);
  // A one-line label: the system when the configuration names it, the redacted address otherwise.
  const who = systemId === undefined ? redactedAddress(url) : systemId;
  return new Promise((resolve, reject) => {
    /**
     * Whether the request ever got a connection. A DNS or connect failure never reaches the system,
     * so the caller must not be told the exchange "may have been executed"; a reset after the
     * connection did open may well have been.
     */
    let connected = false;
    const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(
      url,
      { method: input.method, headers, agent: url.protocol === "https:" ? httpsAgent : httpAgent },
      (response) => {
        const chunks: Buffer[] = [];
        let length = 0;
        response.on("data", (chunk: Buffer) => {
          length += chunk.length;
          if (length > input.maxResponseBytes) {
            fail(
              new HostHttpError("ADT_RESPONSE_TOO_LARGE", "response exceeds its size limit", true),
            );
            response.destroy();
          } else {
            chunks.push(chunk);
          }
        });
        response.once("error", fail);
        response.once("aborted", () =>
          fail(
            new HostHttpError(
              "ADT_READ",
              `${who}: connection closed before the answer was complete`,
              true,
            ),
          ),
        );
        response.once("end", () => {
          clearTimeout(timer);
          const responseHeaders: Array<[string, string]> = [];
          for (let index = 0; index + 1 < response.rawHeaders.length; index += 2) {
            const name = response.rawHeaders[index];
            const value = response.rawHeaders[index + 1];
            if (name !== undefined && value !== undefined) responseHeaders.push([name, value]);
          }
          resolve({
            status: response.statusCode ?? 0,
            headers: responseHeaders,
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    request.once("socket", (socket) => {
      const mark = (): void => {
        connected = true;
      };
      if (!socket.connecting) {
        mark();
        return;
      }
      // For HTTPS the TCP connect precedes the TLS handshake; a certificate or handshake failure
      // still sent no request, so only a completed TLS handshake counts as having reached the system.
      if (url.protocol === "https:") (socket as TLSSocket).once("secureConnect", mark);
      else socket.once("connect", mark);
    });
    const timer = setTimeout(() => {
      request.destroy(
        new HostHttpError("E_TIMEOUT", `${who}: timed out after ${input.timeoutMs} ms`, connected),
      );
    }, input.timeoutMs);
    function fail(error: Error): void {
      clearTimeout(timer);
      if (error instanceof HostHttpError) {
        reject(error);
        return;
      }
      const code = (error as NodeJS.ErrnoException).code ?? "";
      const tlsFailure =
        /^(CERT_|ERR_TLS_|ERR_SSL_|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_)/.test(
          code,
        );
      // The reason is classified, not quoted: `getaddrinfo ENOTFOUND <host>` names the host the
      // answer must not carry, and the code says nothing a caller can act on.
      reject(
        new HostHttpError(
          tlsFailure ? "ADT_TLS" : "ADT_NETWORK",
          `${who}: unreachable (${shortReason(error as NodeJS.ErrnoException, tlsFailure)})`,
          connected,
        ),
      );
    }
    request.once("error", fail);
    request.end(input.body);
  });
}
