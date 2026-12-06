/**
 * Who is looking: the signed-in owner, or a visitor (owner decision 2026-12-06: the site is
 * readable without signing in, and every change needs sign-in). One check shared by the gate
 * (proxy.ts), the switch route (app/api/live/control) and the page header.
 */
import { constantTimeEqual } from "@/lib/security/constant-time";
import { SESSION_COOKIE, siteCredentials, verifySessionToken, type Session } from "@/lib/security/session";

/** HTTP Basic auth with SITE_USERNAME / SITE_PASSWORD (scripts, curl -u). */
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

export type Viewer =
  /** No SITE_PASSWORD: the gate is off, so everyone may do everything (local development). */
  | { signedIn: true; via: "open" }
  | { signedIn: true; via: "session"; session: Session }
  | { signedIn: true; via: "basic" }
  | { signedIn: false };

/** From the raw session cookie and Authorization header. */
export async function viewerFrom(sessionCookie: string | undefined, authorization: string | null): Promise<Viewer> {
  const credentials = siteCredentials();
  if (!credentials) return { signedIn: true, via: "open" };
  const session = await verifySessionToken(sessionCookie);
  if (session) return { signedIn: true, via: "session", session };
  if (isAuthorized(authorization, credentials.username, credentials.password)) return { signedIn: true, via: "basic" };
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

/** For server components (the root layout). */
export async function isSignedIn(): Promise<boolean> {
  const { cookies, headers } = await import("next/headers");
  const [jar, head] = await Promise.all([cookies(), headers()]);
  return (await viewerFrom(jar.get(SESSION_COOKIE)?.value, head.get("authorization"))).signedIn;
}
