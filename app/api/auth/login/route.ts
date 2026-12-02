import { NextResponse } from "next/server";

import { isSameOrigin, verifySitePassword } from "@/lib/live/auth";
import { constantTimeEqual } from "@/lib/security/constant-time";
import { SESSION_COOKIE, createSessionToken, safeNextPath, sessionCookieOptions, siteCredentials } from "@/lib/security/session";

export const dynamic = "force-dynamic";

const WRONG_PASSWORD_DELAY_MS = 750;
/** Never equal to a real password: a wrong username still counts toward the lockout. */
const WRONG_USER_SENTINEL = "\u0000wrong-username";

/**
 * Owner sign-in: `{ username, password, trust, next }` -> session cookie (proxy.ts).
 * Same-origin only, and shares the 5-tries-per-10-minutes lockout of lib/live/auth.ts.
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

  const userOk = typeof body.username === "string" && constantTimeEqual(body.username.trim(), credentials.username);
  const check = verifySitePassword(userOk ? body.password : WRONG_USER_SENTINEL);
  if (check === "locked") {
    return json({ ok: false, error: "Too many wrong attempts. Try again in 10 minutes." }, 429);
  }
  if (check !== "ok") {
    await new Promise((resolve) => setTimeout(resolve, WRONG_PASSWORD_DELAY_MS));
    return json({ ok: false, error: "Wrong username or password." }, 401);
  }

  const issued = await createSessionToken(body.trust === true);
  if (!issued) return json({ ok: false, error: "sign-in is not configured" }, 409);
  const response = json({ ok: true, next: safeNextPath(body.next) }, 200);
  response.cookies.set(SESSION_COOKIE, issued.token, sessionCookieOptions(issued.session));
  return response;
}

function json(body: { ok: boolean; error?: string; next?: string }, status: number) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}
