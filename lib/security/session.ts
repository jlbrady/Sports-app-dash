/**
 * Owner login sessions (signed cookie). Server-only: proxy.ts and app/api/auth/*.
 *
 * A token is `v1.<expires epoch ms>.<t|s>.<HMAC-SHA256>`: `t` = trusted device (long, renewed
 * while in use), `s` = this device only for a shorter fixed time. The signing key is derived
 * from SESSION_SECRET (optional), SITE_USERNAME and SITE_PASSWORD, so changing the password or
 * setting/rotating SESSION_SECRET on Vercel signs out every device at once.
 *
 * Arming real money still asks for the password again (app/api/live/control): a long session
 * never turns real money on by itself.
 */

import { constantTimeEqual } from "@/lib/security/constant-time";

export const SESSION_COOKIE = "ssd_session";
const DAY_MS = 24 * 60 * 60 * 1000;
/** A trusted device stays signed in this long after its last visit. */
export const TRUSTED_SESSION_MS = 90 * DAY_MS;
/** Without "trust this device". */
export const STANDARD_SESSION_MS = 7 * DAY_MS;
/** A trusted session is re-issued (sliding) once it has less than this left. */
export const RENEW_BELOW_MS = TRUSTED_SESSION_MS - DAY_MS;

export interface Session {
  expiresAt: number;
  trusted: boolean;
}

function base64Url(bytes: ArrayBuffer) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** The configured credentials, or null when the gate is off (no SITE_PASSWORD). */
export function siteCredentials() {
  const password = process.env.SITE_PASSWORD ?? "";
  if (!password) return null;
  return { username: process.env.SITE_USERNAME || "owner", password };
}

async function sign(payload: string): Promise<string | null> {
  const credentials = siteCredentials();
  if (!credentials) return null;
  const material = new TextEncoder().encode(
    `ssd-session-v1\u0000${process.env.SESSION_SECRET ?? ""}\u0000${credentials.username}\u0000${credentials.password}`
  );
  const key = await crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest("SHA-256", material),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return base64Url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
}

export async function createSessionToken(trusted: boolean, now = Date.now()) {
  const expiresAt = now + (trusted ? TRUSTED_SESSION_MS : STANDARD_SESSION_MS);
  const payload = `v1.${expiresAt}.${trusted ? "t" : "s"}`;
  const signature = await sign(payload);
  if (!signature) return null;
  return { token: `${payload}.${signature}`, session: { expiresAt, trusted } satisfies Session };
}

export async function verifySessionToken(token: string | undefined | null, now = Date.now()): Promise<Session | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1" || (parts[2] !== "t" && parts[2] !== "s")) return null;
  const expiresAt = Number(parts[1]);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return null;
  const trusted = parts[2] === "t";
  // No token may outlive its own kind's lifetime (a forged far-future expiry still needs the key).
  if (expiresAt - now > (trusted ? TRUSTED_SESSION_MS : STANDARD_SESSION_MS)) return null;
  const expected = await sign(parts.slice(0, 3).join("."));
  if (!expected || !constantTimeEqual(parts[3], expected)) return null;
  return { expiresAt, trusted };
}

export function sessionCookieOptions(session: Session) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: new Date(session.expiresAt)
  };
}

/** Only same-site relative paths, so the login page cannot be used as an open redirect. */
export function safeNextPath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/";
  }
  if (value === "/login" || value.startsWith("/login?") || value.startsWith("/api/")) return "/";
  return value;
}
