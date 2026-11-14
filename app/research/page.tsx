import { Alert, Box } from "@mui/material";

import { ClosingLinePanel } from "@/components/research/closing-line-panel";
import { DataSourcePanel } from "@/components/research/data-source-panel";
import { MonitoringPanel } from "@/components/research/monitoring-panel";
import { KpiRow } from "@/components/research/kpi-row";
import { OpportunitiesTable } from "@/components/research/opportunities-table";
import {
  countPositiveExpectedReturns,
  toHealthView,
  toClosingLineView,
  toMonitoringView,
  toOpportunityView,
  toRealizedPnlKpi
} from "@/lib/research/adapter";
import {
  getActiveOpportunities,
  getClosingLine,
  getHealth,
  getMonitoring,
  getPerformanceSummary,
  getResearchEnvironment
} from "@/lib/research/service";
import { formatSignedPercentFromDecimal } from "@/lib/research/adapter";

export const dynamic = "force-dynamic";

export default async function ResearchActivePage() {
  const [opportunities, performance, health, monitoring, closingLine] = await Promise.all([
    getActiveOpportunities(),
    getPerformanceSummary(),
    getHealth(),
    getMonitoring(),
    getClosingLine()
  ]);

  const views = opportunities.data.map(toOpportunityView);
  const expectedReturns = views
    .map((view) => view.expectedReturn)
    .filter((value): value is number => value !== null);
  const averageExpectedReturn =
    expectedReturns.length > 0
      ? expectedReturns.reduce((total, value) => total + value, 0) / expectedReturns.length
      : null;
  const positiveNetEvCount = countPositiveExpectedReturns(views);
  const noPositiveNetEv = views.length > 0 && positiveNetEvCount === 0;
  const summary = performance.data;

  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <KpiRow
        items={[
          {
            label: "Active raw-edge rows",
            value: String(views.length),
            detail:
              "Rows the backend still marks active; raw edge can remain positive while net EV is negative after costs."
          },
          {
            label: "Positive net EV",
            value: String(positiveNetEvCount),
            detail:
              positiveNetEvCount > 0
                ? "Rows with positive expected return after fees and allowances."
                : "No active row clears costs with positive expected value.",
            tone: positiveNetEvCount > 0 ? "positive" : "warning"
          },
          {
            label: "Average expected return",
            value: formatSignedPercentFromDecimal(averageExpectedReturn),
            detail: "Mean backend EV across the listed opportunities (net per $1 payout).",
            tone: (averageExpectedReturn ?? 0) >= 0 ? "positive" : "negative"
          },
          toRealizedPnlKpi({
            realizedNetPnl: summary.realized_net_pnl,
            closedTrades: summary.closed_trades,
            source: performance.source,
            environment: getResearchEnvironment()
          }),
          {
            label: "Open paper trades",
            value: String(summary.open_trades),
            detail: "Demo trades awaiting settlement; no real money is at risk."
          }
        ]}
      />

      {noPositiveNetEv ? (
        <Alert severity="info" variant="outlined">
          Paper Trading / Demo: no positive net-EV opportunity is present. {views.length} active raw-edge row
          {views.length === 1 ? "" : "s"} remain visible so the cost-negative result is explicit
          rather than looking like an empty or broken page.
        </Alert>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gap: 3,
          gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 1.9fr) minmax(320px, 0.75fr)" }
        }}
      >
        <Box sx={{ display: "grid", gap: 3, alignContent: "start", minWidth: 0 }}>
          <OpportunitiesTable mode="active" opportunities={views} />
          {closingLine.data ? (
            <ClosingLinePanel view={toClosingLineView(closingLine.data)} />
          ) : (
            <Alert severity="info" variant="outlined">
              {closingLine.error ?? "Closing-line evidence is unavailable."}
            </Alert>
          )}
        </Box>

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
