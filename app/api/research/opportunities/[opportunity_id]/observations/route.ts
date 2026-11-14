import { NextResponse } from "next/server";

import { toObservationView } from "@/lib/research/adapter";
import { getOpportunityObservations } from "@/lib/research/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ opportunity_id: string }> }
) {
  const { opportunity_id: opportunityId } = await context.params;
  const result = await getOpportunityObservations(opportunityId);
  const items = (result.data ?? []).map(toObservationView);

  return NextResponse.json({
    items,
    total: items.length,
    source: result.source,
    error: result.error
  });
}
