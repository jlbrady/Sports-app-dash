import { constantTimeEqual } from "@/lib/security/constant-time";

/**
 * Server-only checks for the real-money switch (backend docs/LIVE_TRADING.md).
 *
 * Turning real money ON needs the site password re-entered, even though the owner gate
 * (`proxy.ts`) already asked for it: a left-open browser tab must not be enough. Turning it OFF
 * needs no password, so stopping is never harder than starting.
 */

export type PasswordCheck = "ok" | "not_configured" | "wrong" | "locked";

/** Wrong passwords allowed per window before this server instance refuses for a while. */
export const MAX_FAILED_ATTEMPTS = 5;
export const FAILURE_WINDOW_MS = 10 * 60_000;

interface AttemptState {
  failures: number[];
}

const attempts: AttemptState = { failures: [] };

export function resetPasswordAttempts() {
  attempts.failures = [];
}

/**
 * The owner's counter only (owner decision 2026-12-11 added a guest account): the login route
 * never calls this for the username "guest", whose password is public, so strangers mistyping
 * it can neither lock the owner out nor, by signing in, clear the owner's failures.
 *
 * Compare a candidate with `SITE_PASSWORD`. Without a configured site password real money
 * cannot be armed at all. Repeated wrong guesses lock this instance for `FAILURE_WINDOW_MS`
 * (per serverless instance; the owner gate in front already requires the password too).
 */
export function verifySitePassword(candidate: unknown, now = Date.now()): PasswordCheck {
  const expected = process.env.SITE_PASSWORD ?? "";
  if (!expected) return "not_configured";
  attempts.failures = attempts.failures.filter((at) => now - at < FAILURE_WINDOW_MS);
  if (attempts.failures.length >= MAX_FAILED_ATTEMPTS) return "locked";
  if (typeof candidate === "string" && constantTimeEqual(candidate, expected)) {
    attempts.failures = [];
    return "ok";
  }
  attempts.failures.push(now);
  return "wrong";
}

/**
 * The switch accepts only same-origin requests from this site's pages: a browser on another
 * site cannot submit it with the owner's saved Basic-auth credentials (CSRF). A request with
 * no Origin header (not a browser form or fetch) is refused too.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  return originHost === host;
}
