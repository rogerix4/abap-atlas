import type { IncomingHttpHeaders, IncomingMessage } from "node:http";
import { listenHttp } from "./http.js";

export interface JwksReply {
  status?: number;
  body?: unknown;
}

export interface JwksRequestRecord {
  method?: string;
  url?: string;
  headers: IncomingHttpHeaders;
}

export interface JwksServerHandle {
  url: string;
  requests: JwksRequestRecord[];
  close: () => Promise<void>;
}

let sequence = 0;

export async function startJwksServer(
  reply: (count: number, request: IncomingMessage) => JwksReply,
): Promise<JwksServerHandle> {
  const requests: JwksRequestRecord[] = [];
  const path = `/jwks-${++sequence}`;
  const server = await listenHttp((request, response) => {
    requests.push({ method: request.method, url: request.url, headers: request.headers });
    const plan = reply(requests.length, request);
    response.setHeader("content-type", "application/json");
    response.statusCode = plan.status ?? 200;
    response.end(JSON.stringify(plan.body ?? {}));
  });
  return {
    url: `${server.origin}${path}`,
    requests,
    close: server.close,
  };
}
