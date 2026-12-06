import { Oxanium, Share_Tech_Mono } from "next/font/google";
import { after } from "next/server";

import { UpNext } from "@/components/home/up-next";
import { loadHomeSnapshot } from "@/lib/home/snapshot";
import { boardNeedsRefresh } from "@/lib/sports/board-age";
import { getDashboardPayload } from "@/lib/sports/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const display = Oxanium({ subsets: ["latin"], variable: "--home-display", weight: ["500", "600", "700", "800"] });
const led = Share_Tech_Mono({ subsets: ["latin"], variable: "--home-led", weight: ["400"] });

/**
 * Up Next (owner's pick, 2026-12-06): every game that matters — favourite teams, open bets,
 * the model's edges — by day, with where to watch. Read-only; the Paper/Live switch stays in
 * the site header and on /live.
 */
export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const snapshot = await loadHomeSnapshot({ sample: (await searchParams).sample === "1" });

  // The page and /api/dashboard run as separate functions, so the browser's refresh does not
  // renew this function's board. Rebuild it here once the response has been sent; a build
  // with failed sources is never kept, so a failed attempt changes nothing.
  if (snapshot.source === "live" && boardNeedsRefresh(snapshot.boardGeneratedAt ?? "")) {
    after(async () => {
      await getDashboardPayload();
    });
  }

  return (
    <div className={`${display.variable} ${led.variable}`}>
      <UpNext snapshot={snapshot} />
    </div>
  );
}
