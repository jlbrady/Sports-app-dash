import { Box, Typography } from "@mui/material";

import { ClosingLinePanel } from "@/components/research/closing-line-panel";
import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { MonitoringPanel } from "@/components/research/monitoring-panel";
import { OpportunitiesTable } from "@/components/research/opportunities-table";
import {
  countPositiveExpectedReturns,
  formatCurrency,
  toClosingLineView,
  toMonitoringView,
  toOpportunityView,
  toRealizedPnlKpi,
  worstSource
} from "@/lib/research/adapter";
import {
  getActiveOpportunities,
  getClosingLine,
  getHealth,
  getMonitoring,
  getPerformanceSummary
} from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchActivePage() {
  const [opportunities, performance, health, monitoring, closingLine] = await Promise.all([
    getActiveOpportunities(),
    getPerformanceSummary(),
    getHealth(),
    getMonitoring(),
    getClosingLine()
  ]);

  const views = (opportunities.data?.items ?? []).map(toOpportunityView);
  const tracked = opportunities.data?.total ?? null;
  const positive = opportunities.data ? countPositiveExpectedReturns(views) : null;
  const summary = performance.data;

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        error={opportunities.error}
        fetchedAt={opportunities.fetchedAt}
        health={health.data}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        source={worstSource(opportunities.source, performance.source)}
      />

      <KpiRow
        items={[
          {
            label: "Markets tracked",
            value: tracked === null ? "—" : String(tracked),
            detail: "Active market sides with a positive raw edge."
          },
          {
            label: "EV > 0 after fee",
            value: positive === null ? "—" : String(positive),
            detail: "Sides the paper strategy would consider.",
            tone: positive ? "positive" : "default"
          },
          {
            label: "Open positions",
            value: summary ? String(summary.open_trades) : "—",
            detail: summary ? `${formatCurrency(summary.open_staked ?? 0)} simulated stake, taker and retired maker` : "Unavailable"
          },
          {
            label: "Expected P&L, open",
            kind: "estimate",
            value:
              summary?.open_expected_net_pnl === null || summary?.open_expected_net_pnl === undefined
                ? "—"
                : formatCurrency(summary.open_expected_net_pnl, { signed: true }),
            detail: "Model estimate at entry; not a result.",
            tone: (summary?.open_expected_net_pnl ?? 0) > 0 ? "positive" : "default"
          },
          toRealizedPnlKpi({
            realizedNetPnl: summary?.realized_net_pnl ?? null,
            closedTrades: summary?.closed_trades ?? 0,
            source: performance.source
          })
        ]}
      />

      {opportunities.data ? (
        <OpportunitiesTable mode="active" opportunities={views} total={opportunities.data.total} />
      ) : null}

      {closingLine.data ? (
        <ClosingLinePanel view={toClosingLineView(closingLine.data)} />
      ) : (
        <Typography color="text.secondary" variant="body2">
          Closing-line evidence unavailable: {closingLine.error}
        </Typography>
      )}

      <Box
        component="details"
        sx={{
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          minWidth: 0,
          px: 2.5,
          py: 1.5,
          "& > summary": { cursor: "pointer", fontWeight: 600 },
          "&[open] > summary": { mb: 2 }
        }}
      >
        <summary>System health, coverage and request budget</summary>
        {monitoring.data ? (
          <MonitoringPanel view={toMonitoringView(monitoring.data)} />
        ) : (
          <Typography color="text.secondary" variant="body2">
            Monitoring unavailable: {monitoring.error}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
