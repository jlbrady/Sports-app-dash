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
        <Paper component="details" sx={{ borderRadius: 2, p: 2 }} variant="outlined">
          <Typography component="summary" sx={{ cursor: "pointer", fontWeight: 600 }} variant="body2">
            How completed opportunities are shown
          </Typography>
          <Typography color="text.secondary" sx={{ lineHeight: 1.7, mt: 1.25 }} variant="body2">
            Completed signals keep their observation history. The backend supplies the lifecycle
            reason shown with each row.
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
