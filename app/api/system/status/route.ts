import { NextResponse } from "next/server";

import { loadSystem } from "@/lib/system/service";
import { STATUS_META } from "@/lib/system/view";

export const dynamic = "force-dynamic";

/**
 * Overall system status for the header's dot: the backend's checks plus the website's own
 * reach to the API (the Board's feeds are left to the System page). Never cached.
 */
export async function GET() {
  const { overview } = await loadSystem({ includeBoard: false });
  return NextResponse.json(
    {
      status: overview.status,
      headline: STATUS_META[overview.status].headline,
      counts: overview.counts,
      attention: overview.attention.slice(0, 3).map((c) => `${c.label}: ${c.summary}`),
      checkedAt: new Date().toISOString()
    },
    { headers: { "cache-control": "no-store" } }
  );
}
