import { Box } from "@mui/material";

import { LiveStatus } from "@/components/research/live-status";
import { OpportunitiesTable } from "@/components/research/opportunities-table";
import { toOpportunityView } from "@/lib/research/adapter";
import { getHealth, getHistoricalOpportunities } from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchHistoryPage() {
  const [history, health] = await Promise.all([getHistoricalOpportunities(), getHealth()]);
  const views = (history.data?.items ?? []).map(toOpportunityView);

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        error={history.error}
        fetchedAt={history.fetchedAt}
        health={health.data}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        source={history.source}
      />
      {history.data ? (
        <OpportunitiesTable mode="history" opportunities={views} total={history.data.total} />
      ) : null}
    </Box>
  );
}
