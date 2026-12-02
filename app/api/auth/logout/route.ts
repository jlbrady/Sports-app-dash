import { NextResponse } from "next/server";

import { isSameOrigin } from "@/lib/live/auth";
import { SESSION_COOKIE } from "@/lib/security/session";

export const dynamic = "force-dynamic";

/** Signs this device out (clears the session cookie). Same-origin only. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "cross-site request refused" }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return response;
}
