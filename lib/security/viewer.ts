/**
 * Who is looking: the owner, the guest, or someone signed out.
 *
 * Owner decision 2026-12-11: every page and API needs sign-in. The owner account can change
 * things; the guest account (guest / guest) can only read. (This replaces the 2026-12-06
 * decision that the site was readable without signing in.)
 *
 * The one sign-in check, shared by the gate (proxy.ts), the switch route (app/api/live/control)
 * and the page header. Ask `canChange(viewer)` before allowing any change.
 */
import { GUEST_PASSWORD, guestEnabled, isGuestUsername, type Role } from "@/lib/security/accounts";
import { constantTimeEqual } from "@/lib/security/constant-time";
import { SESSION_COOKIE, siteCredentials, verifySessionToken, type Session } from "@/lib/security/session";

function basicPair(header: string | null): { username: string; password: string } | null {
  if (!header?.startsWith("Basic ")) return null;
  let decoded = "";
  try {
    decoded = atob(header.slice(6).trim());
  } catch {
    return null;
  }
  const separator = decoded.indexOf(":");
  if (separator < 0) return null;
  return { username: decoded.slice(0, separator), password: decoded.slice(separator + 1) };
}

/** HTTP Basic auth against one account (scripts, curl -u). */
export function isAuthorized(header: string | null, username: string, password: string) {
  const pair = basicPair(header);
  if (!pair) return false;
  // Both compared in full, so timing does not reveal which part or how much matched.
  const userOk = constantTimeEqual(pair.username, username);
  const passOk = constantTimeEqual(pair.password, password);
  return userOk && passOk;
}

/**
 * The role HTTP Basic auth signs in as: the owner (SITE_USERNAME / SITE_PASSWORD), or the guest
 * (`curl -u guest:guest`) while the guest account is on. Both accounts are always compared, in
 * constant time, so timing does not reveal which one matched.
 */
export function basicAuthRole(header: string | null, owner: { username: string; password: string }): Role | null {
  const pair = basicPair(header);
  if (!pair) return null;
  // Every comparison runs (no short-circuit) before any result is used.
  const ownerUser = constantTimeEqual(pair.username, owner.username);
  const ownerPass = constantTimeEqual(pair.password, owner.password);
  const guestUser = isGuestUsername(pair.username);
  const guestPass = constantTimeEqual(pair.password, GUEST_PASSWORD);
  if (ownerUser && ownerPass) return "owner";
  return guestUser && guestPass && guestEnabled(owner.username) ? "guest" : null;
}

export type Viewer =
  /** No SITE_PASSWORD: the gate is off, so everyone may do everything (local development). */
  | { signedIn: true; role: "owner"; via: "open" }
  | { signedIn: true; role: Role; via: "session"; session: Session }
  | { signedIn: true; role: Role; via: "basic" }
  | { signedIn: false };

/** Only the owner (or anyone while the gate is off) may change anything. */
export function canChange(viewer: Viewer): boolean {
  return viewer.signedIn && viewer.role === "owner";
}

/** From the raw session cookie and Authorization header. */
export async function viewerFrom(sessionCookie: string | undefined, authorization: string | null): Promise<Viewer> {
  const credentials = siteCredentials();
  if (!credentials) return { signedIn: true, role: "owner", via: "open" };
  const session = await verifySessionToken(sessionCookie);
  if (session) return { signedIn: true, role: session.role, via: "session", session };
  const role = basicAuthRole(authorization, credentials);
  if (role) return { signedIn: true, role, via: "basic" };
  return { signedIn: false };
}

/** For route handlers: reads the request's own cookie and Authorization header. */
export function viewerOfRequest(request: Request): Promise<Viewer> {
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  return viewerFrom(cookie, request.headers.get("authorization"));
}

/** For server components (the root layout): the signed-in role, or null when signed out. */
export async function viewerRole(): Promise<Role | null> {
  const { cookies, headers } = await import("next/headers");
  const [jar, head] = await Promise.all([cookies(), headers()]);
  const viewer = await viewerFrom(jar.get(SESSION_COOKIE)?.value, head.get("authorization"));
  return viewer.signedIn ? viewer.role : null;
}
