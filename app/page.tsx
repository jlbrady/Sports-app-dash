import { DashboardShell } from "@/components/dashboard-shell";
import { getPageDashboardPayload } from "@/lib/sports/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await getPageDashboardPayload();

  return <DashboardShell initialData={initialData} />;
}
