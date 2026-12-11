import { NextResponse } from "next/server";

import { isSameOrigin, verifySitePassword } from "@/lib/live/auth";
import { GUEST_PASSWORD, guestEnabled, isGuestUsername, type Role } from "@/lib/security/accounts";
import { constantTimeEqual } from "@/lib/security/constant-time";
import { SESSION_COOKIE, createSessionToken, safeNextPath, sessionCookieOptions, siteCredentials } from "@/lib/security/session";

export const dynamic = "force-dynamic";

const WRONG_PASSWORD_DELAY_MS = 750;
/** Never equal to a real password: a wrong username still counts toward the lockout. */
const WRONG_USER_SENTINEL = "\u0000wrong-username";

/**
 * Sign-in: `{ username, password, trust, next }` -> session cookie with the matching role
 * (proxy.ts; owner decision 2026-12-11: the owner can change things, the guest can only read).
 * Same-origin only.
 *
 * The owner is checked first and shares the 5-tries-per-10-minutes lockout of lib/live/auth.ts
 * (a wrong username counts too). The username "guest" is the guest account: its password is
 * public, so its wrong attempts are not counted at all (strangers mistyping it must never lock
 * the owner out), and a guest sign-in never touches, so never resets, the owner's counter.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json({ ok: false, error: "cross-site request refused" }, 403);
  }
  const credentials = siteCredentials();
  if (!credentials) {
    return json({ ok: true, next: "/" }, 200); // gate is off: nothing to sign in to
  }
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "expected a JSON object" }, 400);
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  // Both usernames compared in full before either result is used.
  const ownerUser = constantTimeEqual(username, credentials.username);
  const guestUser = isGuestUsername(username) && guestEnabled(credentials.username);

  let role: Role;
  if (ownerUser || !guestUser) {
    const check = verifySitePassword(ownerUser ? body.password : WRONG_USER_SENTINEL);
    if (check === "locked") {
      return json({ ok: false, error: "Too many wrong attempts. Try again in 10 minutes." }, 429);
    }
    if (check !== "ok") return wrongCredentials();
    role = "owner";
  } else {
    const passOk = typeof body.password === "string" && constantTimeEqual(body.password, GUEST_PASSWORD);
    if (!passOk) return wrongCredentials();
    role = "guest";
  }

  const issued = await createSessionToken(role, body.trust === true);
  if (!issued) return json({ ok: false, error: "sign-in is not configured" }, 409);
  const response = json({ ok: true, next: safeNextPath(body.next) }, 200);
  response.cookies.set(SESSION_COOKIE, issued.token, sessionCookieOptions(issued.session));
  return response;
}

async function wrongCredentials() {
  await new Promise((resolve) => setTimeout(resolve, WRONG_PASSWORD_DELAY_MS));
  return json({ ok: false, error: "Wrong username or password." }, 401);
}

function json(body: { ok: boolean; error?: string; next?: string }, status: number) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}
