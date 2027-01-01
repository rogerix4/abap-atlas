import { createSign, generateKeyPairSync, type KeyObject } from "node:crypto";

export interface TestKeyPair {
  privateKey: KeyObject;
  publicKey: KeyObject;
}

export function generateRsaKey(): TestKeyPair {
  return generateKeyPairSync("rsa", { modulusLength: 2048 });
}

export function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

export function encodeJwt(
  header: Record<string, unknown>,
  claims: Record<string, unknown>,
  signature = "",
): string {
  return `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}.${signature}`;
}

export function signJwt(
  key: TestKeyPair,
  claims: Record<string, unknown>,
  header: Record<string, unknown> = {},
): string {
  const fullHeader = { alg: "RS256", typ: "JWT", ...header };
  const unsigned = `${base64url(JSON.stringify(fullHeader))}.${base64url(JSON.stringify(claims))}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  return `${unsigned}.${signer.sign(key.privateKey).toString("base64url")}`;
}

export function publicJwk(key: TestKeyPair, kid?: string): Record<string, unknown> {
  const jwk = key.publicKey.export({ format: "jwk" }) as { n?: string; e?: string };
  return {
    kty: "RSA",
    n: jwk.n,
    e: jwk.e,
    ...(kid === undefined ? {} : { kid }),
  };
}
