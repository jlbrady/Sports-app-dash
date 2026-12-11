import { NextResponse } from "next/server";

import { isSameOrigin, verifySitePassword } from "@/lib/live/auth";
import { LIVE_BOOKS, LiveBackendError, setLiveArmed, setLiveBook, type LiveBook } from "@/lib/live/backend";
import type { LiveStatusDto, LiveStatusResponse } from "@/lib/live/types";
import { GUEST_READ_ONLY } from "@/lib/security/accounts";
import { canChange, viewerOfRequest } from "@/lib/security/viewer";

export const dynamic = "force-dynamic";

/** Slows password guessing; the owner gate in front already asks for the same password. */
const WRONG_PASSWORD_DELAY_MS = 750;

/**
 * The real-money switch (backend docs/LIVE_TRADING.md).
 *
 *   { "mode": "live", "password": "...", "confirm": true }  -> real money ON
 *   { "mode": "paper" }                                     -> real money OFF (no password)
 *   { "book": "novig", "on": true, "password": "...", "confirm": true }
 *                                                           -> that book may get real money
 *   { "book": "novig", "on": false }                        -> that book gets none (no password)
 *
 * Same-origin and owner only (owner decision 2026-12-11: every page and API needs sign-in; the
 * owner account can change things, the guest account can only read). proxy.ts refuses a
 * signed-out or guest POST first, and this repeats it so the switch never depends on the gate
 * alone: a guest gets 403 in either direction. Turning OFF needs nothing more than the owner's
 * sign-in, as before. ON requires the site password (SITE_PASSWORD) and an explicit confirm;
 * the backend then also requires its control token and a ready executor. This route never
 * talks to a venue: it flips the backend's arm switch, and the backend's executor trades.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json({ ok: false, error: "cross-site request refused" }, 403);
  }
  const viewer = await viewerOfRequest(request);
  if (!viewer.signedIn) {
    return json({ ok: false, error: "Sign in required" }, 401);
  }
  if (!canChange(viewer)) {
    return json({ ok: false, error: GUEST_READ_ONLY }, 403);
  }
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "expected a JSON object" }, 400);
  }

  const note = typeof body.note === "string" ? body.note.slice(0, 200) : undefined;

  if ("book" in body) {
    const book = body.book;
    if (typeof book !== "string" || !(LIVE_BOOKS as readonly string[]).includes(book)) {
      return json({ ok: false, error: 'book must be "kalshi", "novig" or "prophetx"' }, 400);
    }
    if (body.on !== true && body.on !== false) {
      return json({ ok: false, error: "on must be true or false" }, 400);
    }
    if ("mode" in body) {
      return json({ ok: false, error: "send either a mode or a book switch" }, 400);
    }
    if (body.on) {
      const refused = await passwordRefusal(body, "confirm to let this book receive real money");
      if (refused) return refused;
    }
    return forward(() => setLiveBook(book as LiveBook, body.on === true, note));
  }

  const mode = body.mode;
  if (mode !== "live" && mode !== "paper") {
    return json({ ok: false, error: 'mode must be "live" or "paper"' }, 400);
  }

  if (mode === "live") {
    const refused = await passwordRefusal(body, "confirm the limits to turn on real money");
    if (refused) return refused;
  }

  return forward(() => setLiveArmed(mode === "live", note));
}

/** ON needs an explicit confirm and the site password; null when both are given. */
async function passwordRefusal(body: Record<string, unknown>, confirmMessage: string) {
  if (body.confirm !== true) {
    return json({ ok: false, error: confirmMessage }, 400);
  }
  const check = verifySitePassword(body.password);
  if (check === "not_configured") {
    return json(
      { ok: false, error: "Set SITE_PASSWORD on Vercel first: real money needs the site password." },
      409
    );
  }
  if (check === "locked") {
    return json({ ok: false, error: "Too many wrong passwords. Try again in 10 minutes." }, 429);
  }
  if (check === "wrong") {
    await new Promise((resolve) => setTimeout(resolve, WRONG_PASSWORD_DELAY_MS));
    return json({ ok: false, error: "Wrong password." }, 401);
  }
  return null;
}

async function forward(send: () => Promise<LiveStatusDto>) {
  try {
    const status = await send();
    return json({ ok: true, status }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : "control request failed";
    const code = error instanceof LiveBackendError ? error.status : 502;
    // 409 from the backend: the executor is not ready (server switch, key, heartbeat).
    return json({ ok: false, error: message }, [401, 409, 503].includes(code) ? code : 502);
  }
}

function json(body: LiveStatusResponse, status: number) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}
