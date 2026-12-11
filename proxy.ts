import { NextResponse, type NextRequest } from "next/server";

import { RENEW_BELOW_MS, SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/security/session";
import { viewerFrom } from "@/lib/security/viewer";

export { isAuthorized } from "@/lib/security/viewer";

/**
 * Owner gate. Off until SITE_PASSWORD is set on Vercel. Then:
 *
 * - Reading is open (owner decision 2026-12-06: "make the entire site read only when not
 *   signed in"): anyone may GET or HEAD pages and read APIs.
 * - Every change needs the owner: any other method answers 401 (APIs) or goes to /login (pages)
 *   unless the request carries a signed login session from /login (lib/security/session.ts: 7
 *   days, or 90 days renewed on use with "Trust this device") or HTTP Basic auth with
 *   SITE_USERNAME / SITE_PASSWORD. A forced board rebuild (/api/dashboard?force=1) counts as a
 *   change, since it makes the server call every upstream at once.
 *
 * The Paper/Live switch (app/api/live/control) checks sign-in again itself, and arming real
 * money asks for the password again regardless.
 */
const AUTH_PATHS = new Set(["/login", "/api/auth/login", "/api/auth/logout"]);
const READ_METHODS = new Set(["GET", "HEAD"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (AUTH_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const viewer = await viewerFrom(request.cookies.get(SESSION_COOKIE)?.value, request.headers.get("authorization"));
  if (viewer.signedIn) {
    const response = NextResponse.next();
    // Sliding renewal: a trusted device in use never reaches its 90-day expiry.
    if (viewer.via === "session" && viewer.session.trusted && viewer.session.expiresAt - Date.now() < RENEW_BELOW_MS) {
      const renewed = await createSessionToken(true);
      if (renewed) response.cookies.set(SESSION_COOKIE, renewed.token, sessionCookieOptions(renewed.session));
    }
    return response;
  }

  const forcedRebuild = pathname === "/api/dashboard" && request.nextUrl.searchParams.get("force") === "1";
  if (READ_METHODS.has(request.method) && !forcedRebuild) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    // No WWW-Authenticate: a page's background fetch must not pop the browser's Basic dialog.
    return NextResponse.json(
      { ok: false, error: "Sign in to change anything" },
      { status: 401, headers: { "cache-control": "no-store" } }
    );
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname);
  return NextResponse.redirect(login, 303);
}

export const config = {
  // Everything except Next's static assets, the icon and Vercel's own /_vercel/ routes (Web
  // Analytics script and page-view beacon; they serve no site data).
  matcher: ["/((?!_next/static|_next/image|_vercel/|icon.svg|favicon.ico).*)"]
};
