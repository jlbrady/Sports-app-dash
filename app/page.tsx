import { DashboardShell } from "@/components/dashboard-shell";
import { getDashboardPayload } from "@/lib/sports/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await getDashboardPayload();

  return <DashboardShell initialData={initialData} />;
}
