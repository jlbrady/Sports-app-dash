import { Box } from "@mui/material";

import { DataSourcePanel } from "@/components/research/data-source-panel";
import { KpiRow } from "@/components/research/kpi-row";
import { ObservationsTable } from "@/components/research/observations-table";
import { toHealthView, toObservationListItemView } from "@/lib/research/adapter";
import { getHealth, getObservations } from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchObservationsPage() {
  const [observations, health] = await Promise.all([getObservations(), getHealth()]);
  const views = observations.data.map(toObservationListItemView);
  const censusCount = views.filter((view) => view.scopeLabel === "Census").length;
  const noResearchCount = views.filter(
    (view) => view.researchDecisionLabel === "No research candidate"
  ).length;
  const diagnosticCount = views.filter((view) => view.decisionLabel === "Diagnostic only").length;

  return (
    <Box
      sx={{
        display: "grid",
        gap: 3,
        gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 2.4fr) minmax(320px, 0.75fr)" }
      }}
    >
      <Box sx={{ display: "grid", gap: 3, alignContent: "start" }}>
        <KpiRow
          items={[
            {
              label: "Stored observations",
              value: String(views.length),
              detail: "Every observation returned by the selected backend environment."
            },
            {
              label: "Unattached census",
              value: String(censusCount),
              detail: "Rows stored without an opportunity, including rejected/scored evidence."
            },
            {
              label: "No research candidate",
              value: String(noResearchCount),
              detail: "Backend research state on the returned observation rows."
            },
            {
              label: "Diagnostic only",
              value: String(diagnosticCount),
              detail: "Rows observed for evidence but never eligible as a paper decision."
            }
          ]}
        />
        <ObservationsTable observations={views} />
      </Box>

      <DataSourcePanel
        baseUrl={observations.baseUrl}
        error={observations.error}
        generatedAt={observations.generatedAt}
        health={health.data ? toHealthView(health.data) : null}
        source={observations.source}
      />
    </Box>
  );
}
