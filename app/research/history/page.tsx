import { Box, Paper, Typography } from "@mui/material";

import { DataSourcePanel } from "@/components/research/data-source-panel";
import { OpportunitiesTable } from "@/components/research/opportunities-table";
import { toHealthView, toOpportunityView } from "@/lib/research/adapter";
import { getHealth, getHistoricalOpportunities } from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchHistoryPage() {
  const [history, health] = await Promise.all([getHistoricalOpportunities(), getHealth()]);
  const views = history.data.map(toOpportunityView);

  return (
    <Box
      sx={{
        display: "grid",
        gap: 3,
        gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 1.9fr) minmax(320px, 0.75fr)" }
      }}
    >
      <Box sx={{ display: "grid", gap: 3, alignContent: "start" }}>
        <Paper sx={{ borderRadius: "20px", p: 2.25 }}>
          <Typography color="text.secondary" variant="overline">
            Opportunity lifecycle
          </Typography>
          <Typography sx={{ mt: 0.4 }} variant="h6">
            Why an opportunity stops qualifying
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75, lineHeight: 1.7 }} variant="body2">
            Expired, invalidated, settled and event-started rows keep their observation history.
            A short human-readable reason is requested from the backend
            (docs/API_CONTRACT_REQUESTS.md R-4); until it exists the status enum is shown as-is
            rather than invented.
          </Typography>
        </Paper>

        <OpportunitiesTable mode="history" opportunities={views} />
      </Box>

      <DataSourcePanel
        baseUrl={history.baseUrl}
        error={history.error}
        generatedAt={history.generatedAt}
        health={health.data ? toHealthView(health.data) : null}
        source={history.source}
      />
    </Box>
  );
}
