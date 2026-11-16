import { after } from "next/server";

import { DashboardShell } from "@/components/dashboard-shell";
import { boardNeedsRefresh } from "@/lib/sports/board-age";
import { getDashboardPayload, getPageDashboardPayload } from "@/lib/sports/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await getPageDashboardPayload();

  // The page and /api/dashboard run as separate functions, so the browser's refresh does not
  // renew this function's board. Rebuild it here once the response has been sent; a build
  // with failed sources is never kept, so a failed attempt changes nothing.
  if (boardNeedsRefresh(initialData.generatedAt)) {
    after(async () => {
      await getDashboardPayload();
    });
  }

  return <DashboardShell initialData={initialData} />;
}
