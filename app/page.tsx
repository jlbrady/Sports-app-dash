import { DashboardShell } from "@/components/dashboard-shell";
import { getCachedDashboardPayload } from "@/lib/sports/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await getCachedDashboardPayload();

  return <DashboardShell initialData={initialData} />;
}
