import { NextResponse, type NextRequest } from "next/server";

import { GUEST_READ_ONLY } from "@/lib/security/accounts";
import { RENEW_BELOW_MS, SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/security/session";
import { canChange, viewerFrom } from "@/lib/security/viewer";

export { isAuthorized } from "@/lib/security/viewer";

/**
 * The sign-in wall. Off until SITE_PASSWORD is set on Vercel (local development: everything
 * open). Then (owner decision 2026-12-11: every page and API needs sign-in; the owner account can
 * change things, the guest account (guest / guest) can only read):
 *
 * - Signed out: only the login page, the sign-in/out routes and robots.txt answer. Every other
 *   page redirects to /login (303), every API answers 401, whatever the method.
 * - Guest: may GET or HEAD every page and read API. Anything else answers 403 "Guest access is
 *   read-only", and so does a forced board rebuild (/api/dashboard?force=1), which makes the
 *   server call every upstream at once.
 * - Owner: everything.
 *
 * Sign-in is a signed login session from /login (lib/security/session.ts: 7 days, or 90 days
 * renewed on use with "Trust this device") or HTTP Basic auth for scripts (curl -u), checked by
 * lib/security/viewer.ts. The Paper/Live switch (app/api/live/control) checks the owner role
 * again itself, and arming real money asks for the owner password again regardless.
 */
const OPEN_PATHS = new Set(["/login", "/api/auth/login", "/api/auth/logout", "/robots.txt"]);
const READ_METHODS = new Set(["GET", "HEAD"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (OPEN_PATHS.has(pathname)) {
    return NextResponse.next();
  }
  const isApi = pathname.startsWith("/api/");

  const viewer = await viewerFrom(request.cookies.get(SESSION_COOKIE)?.value, request.headers.get("authorization"));
  if (!viewer.signedIn) {
    if (isApi) {
      // No WWW-Authenticate: a page's background fetch must not pop the browser's Basic dialog.
      return refuse("Sign in required", 401);
    }
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(login, 303);
  }

  const forcedRebuild = pathname === "/api/dashboard" && request.nextUrl.searchParams.get("force") === "1";
  if (!canChange(viewer) && (!READ_METHODS.has(request.method) || forcedRebuild)) {
    return refuse(GUEST_READ_ONLY, 403);
  }

  const response = NextResponse.next();
  // Sliding renewal: a trusted device in use never reaches its 90-day expiry. Keeps the role.
  if (viewer.via === "session" && viewer.session.trusted && viewer.session.expiresAt - Date.now() < RENEW_BELOW_MS) {
    const renewed = await createSessionToken(viewer.role, true);
    if (renewed) response.cookies.set(SESSION_COOKIE, renewed.token, sessionCookieOptions(renewed.session));
  }
  return response;
}

function refuse(error: string, status: 401 | 403) {
  return NextResponse.json({ ok: false, error }, { status, headers: { "cache-control": "no-store" } });
}

export const config = {
  // Everything except Next's static assets, the icon and Vercel's own /_vercel/ routes (Web
  // Analytics script and page-view beacon; they serve no site data).
  matcher: ["/((?!_next/static|_next/image|_vercel/|icon.svg|favicon.ico).*)"]
};
