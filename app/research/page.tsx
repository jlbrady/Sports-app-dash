import { Box, Typography } from "@mui/material";

import { ClosingLinePanel } from "@/components/research/closing-line-panel";
import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { sourceStatus } from "@/lib/research/freshness";
import { MonitoringPanel } from "@/components/research/monitoring-panel";
import { OpportunitiesTable } from "@/components/research/opportunities-table";
import { SourceNotice } from "@/components/research/source-notice";
import {
  countPositiveExpectedReturns,
  formatCurrency,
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
  const freshness = {
    opportunities: sourceStatus("opportunities", opportunities),
    performance: sourceStatus("performance summary", performance),
    closingLine: sourceStatus("closing-line evidence", closingLine)
  };

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        health={health.data}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        sources={[
          freshness.opportunities,
          freshness.performance,
          freshness.closingLine,
          sourceStatus("monitoring", monitoring),
          sourceStatus("server health", health)
        ]}
      />

      <KpiRow
        freshness={freshness.performance}
        items={[
          {
            label: "Markets tracked",
            value: tracked === null ? "—" : String(tracked),
            detail: "Active market sides with a positive raw edge.",
            freshness: freshness.opportunities
          },
          {
            label: "EV > 0 after fee",
            value: positive === null ? "—" : String(positive),
            detail: "Sides the paper strategy would consider.",
            tone: positive ? "positive" : "default",
            freshness: freshness.opportunities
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
        <OpportunitiesTable
          freshness={freshness.opportunities}
          mode="active"
          opportunities={views}
          total={opportunities.data.total}
        />
      ) : (
        <SourceNotice status={freshness.opportunities} />
      )}

      {closingLine.data ? (
        <ClosingLinePanel freshness={freshness.closingLine} view={toClosingLineView(closingLine.data)} />
      ) : (
        <SourceNotice status={freshness.closingLine} />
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
