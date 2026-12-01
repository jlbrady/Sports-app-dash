import { NextResponse, type NextRequest } from "next/server";

/**
 * Owner-only gate (final review 2026-12-01). Off until SITE_PASSWORD is set on Vercel; then
 * every page and API route asks for SITE_USERNAME (default "owner") and SITE_PASSWORD with HTTP
 * Basic auth over HTTPS. One owner needs no account system. Enable it before real money: the
 * pages will then show real positions.
 */
export function proxy(request: NextRequest) {
  const password = process.env.SITE_PASSWORD ?? "";
  if (!password) {
    return NextResponse.next();
  }
  const username = process.env.SITE_USERNAME || "owner";
  if (isAuthorized(request.headers.get("authorization"), username, password)) {
    return NextResponse.next();
  }
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="SillySportsDash", charset="UTF-8"' }
  });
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

function constantTimeEqual(left: string, right: string) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let difference = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

export const config = {
  // Everything except Next's static assets and the icon.
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"]
};
