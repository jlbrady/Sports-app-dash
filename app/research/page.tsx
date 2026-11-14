import { Alert, Box } from "@mui/material";

import { DataSourcePanel } from "@/components/research/data-source-panel";
import { MonitoringPanel } from "@/components/research/monitoring-panel";
import { KpiRow } from "@/components/research/kpi-row";
import { OpportunitiesTable } from "@/components/research/opportunities-table";
import {
  countPositiveExpectedReturns,
  formatCurrency,
  formatSignedPercentFromDecimal,
  toHealthView,
  toMonitoringView,
  toOpportunityView
} from "@/lib/research/adapter";
import {
  getActiveOpportunities,
  getHealth,
  getMonitoring,
  getPerformanceSummary
} from "@/lib/research/service";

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
  const positiveNetEvCount = countPositiveExpectedReturns(views);
  const noPositiveNetEv = views.length > 0 && positiveNetEvCount === 0;
  const summary = performance.data;

  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <DataSourcePanel
        baseUrl={opportunities.baseUrl}
        error={opportunities.error}
        generatedAt={opportunities.generatedAt}
        health={health.data ? toHealthView(health.data) : null}
        source={opportunities.source}
      />
      <KpiRow
        items={[
          {
            label: "Markets tracked",
            value: String(views.length),
            detail:
              "Active market signals, including those below trading thresholds."
          },
          {
            label: "Positive net EV",
            value: String(positiveNetEvCount),
            detail:
              positiveNetEvCount > 0
                ? "Positive expected value after costs."
                : "No positive expected value after costs.",
            tone: positiveNetEvCount > 0 ? "positive" : "warning"
          },
          {
            label: "Average expected return",
            value: formatSignedPercentFromDecimal(averageExpectedReturn),
            detail: "Average net EV per $1 payout.",
            tone: (averageExpectedReturn ?? 0) >= 0 ? "positive" : "negative"
          },
          {
            label: "Realized paper net P&L",
            value: formatCurrency(summary.realized_net_pnl, { signed: true }),
            detail: `Realized across ${summary.closed_trades} settled paper trades; separate from estimated entry EV.`,
            tone: summary.realized_net_pnl >= 0 ? "positive" : "negative"
          },
          {
            label: "Open paper trades",
            value: String(summary.open_trades),
            detail: "Simulated positions awaiting settlement."
          }
        ]}
      />

      {noPositiveNetEv ? (
        <Alert severity="info" variant="outlined">
          No positive net-EV opportunity is present. Tracking {views.length} market signals; none
          currently clear costs.
        </Alert>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gap: 3,
          gridTemplateColumns: "minmax(0, 1fr)",
          minWidth: 0
        }}
      >
        <OpportunitiesTable mode="active" opportunities={views} />

        <Box
          component="details"
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: 2,
            minWidth: 0,
            p: 2,
            "& > summary": { cursor: "pointer", fontWeight: 600 },
            "&[open] > summary": { mb: 2 }
          }}
        >
          <summary>Technical diagnostics: system, coverage and request budget</summary>
          {monitoring.data ? (
            <MonitoringPanel view={toMonitoringView(monitoring.data)} />
          ) : (
            <Alert severity="info" variant="outlined">
              {monitoring.error ?? "Operational monitoring is unavailable."}
            </Alert>
          )}
        </Box>
      </Box>
    </Box>
  );
}

