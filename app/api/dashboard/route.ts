import { NextResponse } from "next/server";

import { getDashboardPayload } from "@/lib/sports/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";
  const payload = await getDashboardPayload({ force });

  return NextResponse.json(payload);
}
