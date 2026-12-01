import { NextResponse } from "next/server";

import { LiveBackendError, getLiveStatus } from "@/lib/live/backend";
import type { LiveStatusResponse } from "@/lib/live/types";

export const dynamic = "force-dynamic";

/** Real-money status for the header toggle and the Live page. Never cached. */
export async function GET() {
  try {
    const status = await getLiveStatus();
    return json({ ok: true, status }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : "status unavailable";
    const code = error instanceof LiveBackendError ? error.status : 502;
    return json({ ok: false, error: message }, code >= 500 ? 502 : code);
  }
}

function json(body: LiveStatusResponse, status: number) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}
