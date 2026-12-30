import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "almuslims_admin_session";
export const ADMIN_SESSION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminTokenPayload {
  sub: string;
  role: "admin";
  iat: number;
  exp: number;
}

function getJwtSecret(): string {
  const secret = process.env.ADMIN_JWT_SECRET || "";
  if (secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ADMIN_JWT_SECRET must be at least 32 characters long.");
    }
    return "almuslims-local-dev-fallback-secret-change-me-32chars";
  }
  return secret;
}

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function safeEqualString(a: string, b: string): boolean {
  const hashA = sha256Buffer(a);
  const hashB = sha256Buffer(b);
  return timingSafeEqual(hashA, hashB);
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.ADMIN_USERNAME;
  const expectedPass = process.env.ADMIN_PASSWORD;

  if (
    !expectedUser ||
    !expectedPass ||
    typeof username !== "string" ||
    typeof password !== "string"
  ) {
    return false;
  }

  const userMatches = safeEqualString(username.trim(), expectedUser);
  const passMatches = safeEqualString(password, expectedPass);
  return userMatches && passMatches;
}

function base64UrlEncode(data: Uint8Array | string): string {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signAdminToken(username: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload: AdminTokenPayload = {
    sub: username,
    role: "admin",
    iat: now,
    exp: now + ADMIN_SESSION_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${header}.${encodedPayload}`;

  const key = await importHmacKey(getJwtSecret());
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(signingInput)
  );
  const encodedSig = base64UrlEncode(new Uint8Array(sig));

  return `${signingInput}.${encodedSig}`;
}

export async function verifyAdminToken(token: string | undefined | null): Promise<AdminTokenPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [header, encodedPayload, encodedSig] = parts;
  if (!header || !encodedPayload || !encodedSig) return null;

  try {
    const headerJson = new TextDecoder().decode(base64UrlDecode(header));
    const parsedHeader = JSON.parse(headerJson) as { alg?: string; typ?: string };
    if (parsedHeader.alg !== "HS256" || parsedHeader.typ !== "JWT") {
      return null;
    }

    const key = await importHmacKey(getJwtSecret());
    const sigBytes = base64UrlDecode(encodedSig);
    const valid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes as BufferSource,
      new TextEncoder().encode(`${header}.${encodedPayload}`)
    );
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlDecode(encodedPayload));
    const payload = JSON.parse(payloadJson) as AdminTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.sub || payload.role !== "admin" || typeof payload.exp !== "number" || payload.exp <= now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function verifyAdminRequest(request: NextRequest | Request): Promise<AdminTokenPayload | null> {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${ADMIN_COOKIE_NAME}=`));
  if (!match) return null;
  try {
    const token = decodeURIComponent(match.slice(ADMIN_COOKIE_NAME.length + 1));
    return verifyAdminToken(token);
  } catch {
    return null;
  }
}
