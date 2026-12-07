import { Box, Typography } from "@mui/material";

import { ClosingLinePanel } from "@/components/research/closing-line-panel";
import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { parseBook } from "@/lib/research/books";
import { sourceStatus } from "@/lib/research/freshness";
import { OpportunitiesTable } from "@/components/research/opportunities-table";
import { SourceNotice } from "@/components/research/source-notice";
import { SystemSummaryCard } from "@/components/system/system-summary-card";
import { buildOverview } from "@/lib/system/view";
import {
  countPositiveExpectedReturns,
  formatCurrency,
  toClosingLineView,
  toOpportunityView,
  toRealizedPnlKpi
} from "@/lib/research/adapter";
import {
  getActiveOpportunities,
  getClosingLine,
  getHealth,
  getPerformanceSummary,
  getSystemHealth
} from "@/lib/research/service";
import { getViewerZone } from "@/lib/time-zone-server";

export const dynamic = "force-dynamic";

export default async function ResearchActivePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const book = parseBook((await searchParams).book);
  const zone = await getViewerZone();
  const [opportunities, performance, health, system, closingLine] = await Promise.all([
    getActiveOpportunities(book),
    getPerformanceSummary(book),
    getHealth(),
    getSystemHealth(),
    getClosingLine(book)
  ]);

  const views = (opportunities.data?.items ?? []).map((item) => toOpportunityView(item, zone));
  const tracked = opportunities.data?.total ?? null;
  const positive = opportunities.data ? countPositiveExpectedReturns(views) : null;
  const summary = performance.data;
  const freshness = {
    opportunities: sourceStatus("opportunities", opportunities),
    performance: sourceStatus("performance summary", performance),
    closingLine: sourceStatus("closing-line evidence", closingLine)
  };

  // A system problem is shown above the table; a healthy system stays a line at the bottom.
  const systemCard = <SystemSummaryCard checks={system.data?.checks ?? null} error={system.error} zone={zone} />;
  const systemHealthy = system.data ? buildOverview(system.data.checks, []).status === "ok" : false;

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        health={health.data}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        sources={[
          freshness.opportunities,
          freshness.performance,
          freshness.closingLine,
          sourceStatus("system health", system),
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
            detail: summary ? `${formatCurrency(summary.open_staked ?? 0)} simulated stake${book === "kalshi" ? ", taker and retired maker" : ""}` : "Unavailable"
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

      {systemHealthy ? null : systemCard}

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
        <ClosingLinePanel freshness={freshness.closingLine} view={toClosingLineView(closingLine.data, zone)} />
      ) : (
        <SourceNotice status={freshness.closingLine} />
      )}

      {systemHealthy ? systemCard : null}
    </Box>
  );
}
