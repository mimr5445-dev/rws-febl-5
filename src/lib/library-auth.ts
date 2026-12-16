import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const OWNER_COOKIE = "rakan_library_owner";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function ownerKey(): string | null {
  const key = process.env.LIBRARY_OWNER_KEY?.trim() ?? "";
  return key.length >= 8 ? key : null;
}

export function ownerKeyConfigured(): boolean {
  return ownerKey() !== null;
}

function sessionToken(key: string): string {
  return createHmac("sha256", key).update("rakan-library-owner:v1").digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function verifyOwnerKey(input: unknown): boolean {
  const key = ownerKey();
  if (!key || typeof input !== "string" || input.length > 512) return false;
  return safeEqual(input, key);
}

export function isOwnerToken(value: string | undefined): boolean {
  const key = ownerKey();
  if (!key || !value) return false;
  return safeEqual(value, sessionToken(key));
}

export function isOwner(request: NextRequest): boolean {
  return isOwnerToken(request.cookies.get(OWNER_COOKIE)?.value);
}

/**
 * SameSite=None lets the cookie work inside the v0 preview iframe; CSRF is blocked
 * because every mutation requires a JSON body, which forces a CORS preflight that
 * this app never approves for other origins.
 */
export function ownerCookieHeader(signIn: boolean): string {
  const key = ownerKey();
  const value = signIn && key ? sessionToken(key) : "";
  const maxAge = signIn && key ? COOKIE_MAX_AGE : 0;
  return `${OWNER_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`;
}

export function isJsonRequest(request: Request): boolean {
  return (request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json");
}

/** Returns an error response when the caller may not change the library, otherwise null. */
export function denyUnlessOwner(request: NextRequest): Response | null {
  if (!ownerKeyConfigured()) {
    return Response.json({ error: "لم يُضبط مفتاح المالك LIBRARY_OWNER_KEY بعد." }, { status: 503 });
  }
  if (!isJsonRequest(request)) {
    return Response.json({ error: "Unsupported content type" }, { status: 415 });
  }
  if (!isOwner(request)) {
    return Response.json({ error: "يلزم تسجيل الدخول بمفتاح المالك." }, { status: 401 });
  }
  return null;
}
