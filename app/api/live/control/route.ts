import { NextResponse } from "next/server";

import { isSameOrigin, verifySitePassword } from "@/lib/live/auth";
import { LiveBackendError, setLiveArmed } from "@/lib/live/backend";
import type { LiveStatusResponse } from "@/lib/live/types";

export const dynamic = "force-dynamic";

/** Slows password guessing; the owner gate in front already asks for the same password. */
const WRONG_PASSWORD_DELAY_MS = 750;

/**
 * The real-money switch (backend docs/LIVE_TRADING.md).
 *
 *   { "mode": "live", "password": "...", "confirm": true }  -> real money ON
 *   { "mode": "paper" }                                     -> real money OFF (no password)
 *
 * Same-origin only. ON requires the site password (SITE_PASSWORD) and an explicit confirm;
 * the backend then also requires its control token and a ready executor. This route never
 * talks to a venue: it flips the backend's arm switch, and the backend's executor trades.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json({ ok: false, error: "cross-site request refused" }, 403);
  }
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "expected a JSON object" }, 400);
  }

  const mode = body.mode;
  if (mode !== "live" && mode !== "paper") {
    return json({ ok: false, error: 'mode must be "live" or "paper"' }, 400);
  }

  if (mode === "live") {
    if (body.confirm !== true) {
      return json({ ok: false, error: "confirm the limits to turn on real money" }, 400);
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
  }

  const note = typeof body.note === "string" ? body.note.slice(0, 200) : undefined;
  try {
    const status = await setLiveArmed(mode === "live", note);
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
