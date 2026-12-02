import { NextResponse, type NextRequest } from "next/server";

import { constantTimeEqual } from "@/lib/security/constant-time";
import {
  RENEW_BELOW_MS,
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieOptions,
  siteCredentials,
  verifySessionToken
} from "@/lib/security/session";

/**
 * Owner-only gate (final review 2026-12-01). Off until SITE_PASSWORD is set on Vercel; then
 * every page and API route needs either
 *
 * - a signed login session cookie from `/login` (lib/security/session.ts): 7 days, or 90 days
 *   renewed on use when the owner ticks "Trust this device" (owner request 2026-12-02: stay
 *   signed in on web and mobile), or
 * - HTTP Basic auth with SITE_USERNAME (default "owner") and SITE_PASSWORD (scripts, curl -u).
 *
 * Pages without either redirect to `/login`; API routes answer 401. One owner needs no account
 * system. Arming real money asks for the password again regardless (app/api/live/control).
 */
const PUBLIC_PATHS = new Set(["/login", "/api/auth/login", "/api/auth/logout"]);

export async function proxy(request: NextRequest) {
  const credentials = siteCredentials();
  if (!credentials) {
    return NextResponse.next();
  }
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) {
    const response = NextResponse.next();
    // Sliding renewal: a trusted device in use never reaches its 90-day expiry.
    if (session.trusted && session.expiresAt - Date.now() < RENEW_BELOW_MS) {
      const renewed = await createSessionToken(true);
      if (renewed) response.cookies.set(SESSION_COOKIE, renewed.token, sessionCookieOptions(renewed.session));
    }
    return response;
  }

  if (isAuthorized(request.headers.get("authorization"), credentials.username, credentials.password)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    // No WWW-Authenticate: a page's background fetch must not pop the browser's Basic dialog.
    return NextResponse.json({ error: "Authentication required" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login, 307);
}

export function isAuthorized(header: string | null, username: string, password: string) {
  if (!header?.startsWith("Basic ")) return false;
  let decoded = "";
  try {
    decoded = atob(header.slice(6).trim());
  } catch {
    return false;
  }
  const separator = decoded.indexOf(":");
  if (separator < 0) return false;
  // Both compared in full, so timing does not reveal which part or how much matched.
  const userOk = constantTimeEqual(decoded.slice(0, separator), username);
  const passOk = constantTimeEqual(decoded.slice(separator + 1), password);
  return userOk && passOk;
}

export const config = {
  // Everything except Next's static assets and the icon.
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"]
};
