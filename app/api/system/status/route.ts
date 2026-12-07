import { NextResponse } from "next/server";

import { loadSystem } from "@/lib/system/service";
import { STATUS_META } from "@/lib/system/view";
import { zoneOfRequest } from "@/lib/time-zone-server";

export const dynamic = "force-dynamic";

/**
 * Overall system status for the header's dot: the backend's checks plus the website's own
 * reach to the API (the Board's sports feeds are not part of system health). Never cached.
 */
export async function GET(request: Request) {
  const { overview } = await loadSystem(zoneOfRequest(request));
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
