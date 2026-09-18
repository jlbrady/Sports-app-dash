import { Alert, Box } from "@mui/material";

import { DataSourcePanel } from "@/components/research/data-source-panel";
import { MonitoringPanel } from "@/components/research/monitoring-panel";
import { KpiRow } from "@/components/research/kpi-row";
import { OpportunitiesTable } from "@/components/research/opportunities-table";
import { toHealthView, toMonitoringView, toOpportunityView } from "@/lib/research/adapter";
import {
  getActiveOpportunities,
  getHealth,
  getMonitoring,
  getPerformanceSummary
} from "@/lib/research/service";
import { formatCurrency, formatSignedPercentFromDecimal } from "@/lib/research/adapter";

export const dynamic = "force-dynamic";

export default async function ResearchActivePage() {
  const [opportunities, performance, health, monitoring] = await Promise.all([
    getActiveOpportunities(),
    getPerformanceSummary(),
    getHealth(),
    getMonitoring()
  ]);

  const views = opportunities.data.map(toOpportunityView);
  const expectedReturns = views
    .map((view) => view.expectedReturn)
    .filter((value): value is number => value !== null);
  const averageExpectedReturn =
    expectedReturns.length > 0
      ? expectedReturns.reduce((total, value) => total + value, 0) / expectedReturns.length
      : null;
  const summary = performance.data;

  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <KpiRow
        items={[
          {
            label: "Open opportunities",
            value: String(views.length),
            detail: "Currently qualifying +EV observations in the research store."
          },
          {
            label: "Average expected return",
            value: formatSignedPercentFromDecimal(averageExpectedReturn),
            detail: "Mean backend EV across the listed opportunities (net per $1 payout).",
            tone: (averageExpectedReturn ?? 0) >= 0 ? "positive" : "negative"
          },
          {
            label: "Simulated net P&L",
            value: formatCurrency(summary.realized_net_pnl, { signed: true }),
            detail: `Across ${summary.closed_trades} settled paper trades.`,
            tone: summary.realized_net_pnl >= 0 ? "positive" : "negative"
          },
          {
            label: "Open paper trades",
            value: String(summary.open_trades),
            detail: "Demo trades awaiting settlement; no real money is at risk."
          }
        ]}
      />

      <Box
        sx={{
          display: "grid",
          gap: 3,
          gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 1.9fr) minmax(320px, 0.75fr)" }
        }}
      >
        <OpportunitiesTable mode="active" opportunities={views} />

        <Box sx={{ display: "grid", gap: 3, alignContent: "start" }}>
          {monitoring.data ? (
            <MonitoringPanel view={toMonitoringView(monitoring.data)} />
          ) : (
            <Alert severity="info" variant="outlined">
              {monitoring.error ?? "Operational monitoring is unavailable."}
            </Alert>
          )}
          <DataSourcePanel
            baseUrl={opportunities.baseUrl}
            error={opportunities.error}
            generatedAt={opportunities.generatedAt}
            health={health.data ? toHealthView(health.data) : null}
            source={opportunities.source}
          />
        </Box>
      </Box>
    </Box>
  );
}
