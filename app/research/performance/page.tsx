import { Box, Typography } from "@mui/material";

import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { SourceNotice } from "@/components/research/source-notice";
import { sourceStatus } from "@/lib/research/freshness";
import { PerformanceBreakdown } from "@/components/research/performance-breakdown";
import { PerformanceChart } from "@/components/research/performance-chart";
import { TradeClosingLinePanel } from "@/components/research/trade-closing-line-panel";
import {
  formatCurrency,
  formatSignedPercentFromDecimal,
  toPerformanceView,
  toRealizedPnlKpi,
  toTradeClosingLineRows
} from "@/lib/research/adapter";
import {
  getHealth,
  getPerformanceSeries,
  getPerformanceSummary,
  getTradeClosingLine
} from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchPerformancePage() {
  const [summary, series, health, tradeClv] = await Promise.all([
    getPerformanceSummary(),
    getPerformanceSeries(),
    getHealth(),
    getTradeClosingLine()
  ]);
  const taker = summary.data?.breakdown_by_strategy?.find((row) => row.strategy_id === "ssd-paper-ev") ?? null;

  const freshness = {
    summary: sourceStatus("performance summary", summary),
    series: sourceStatus("daily P&L series", series),
    tradeClv: sourceStatus("paper-trade closing-line value", tradeClv)
  };
  const view = summary.data ? toPerformanceView(summary.data, series.data ?? []) : null;

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        health={health.data}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        sources={[
          freshness.summary,
          freshness.series,
          freshness.tradeClv,
          sourceStatus("server health", health)
        ]}
      />
      {!view ? <SourceNotice status={freshness.summary} /> : null}

      {view && summary.data ? (
        <>
          {taker ? (
            <Box>
              <Typography color="text.secondary" sx={{ mb: 1 }} variant="overline">
                Taker strategy (active) — realized
              </Typography>
              <KpiRow
                freshness={freshness.summary}
                items={[
                  {
                    label: "Realized net P&L",
                    value: taker.closed_trades ? formatCurrency(taker.realized_net_pnl, { signed: true }) : "—",
                    detail: `${taker.closed_trades} settled · ${taker.open_trades} open`,
                    tone: !taker.closed_trades ? "default" : taker.realized_net_pnl >= 0 ? "positive" : "negative"
                  },
                  {
                    label: "Return on settled stake",
                    value: taker.closed_trades ? formatSignedPercentFromDecimal(taker.realized_return_fraction) : "—",
                    detail: "Noise until about 100 settled trades; closing-line value is the evidence."
                  },
                  {
                    label: "Record",
                    value: `${taker.wins}W – ${taker.losses}L`,
                    detail: `${taker.pushes} push · ${taker.voids} void`
                  }
                ]}
              />
            </Box>
          ) : null}
          <Box>
            <Typography color="text.secondary" sx={{ mb: 1 }} variant="overline">
              All paper trades, taker and retired maker — realized
            </Typography>
            <KpiRow
              freshness={freshness.summary}
              items={[
                toRealizedPnlKpi({
                  realizedNetPnl: summary.data.realized_net_pnl,
                  closedTrades: summary.data.closed_trades,
                  source: summary.source
                }),
                {
                  label: "Return on settled stake",
                  value: summary.data.closed_trades ? view.returnPercentLabel : "—",
                  detail: summary.data.closed_trades ? `${view.totalStakeLabel} settled stake` : "No settled stake yet",
                  tone: !summary.data.closed_trades ? "default" : view.totalNetPnlValue >= 0 ? "positive" : "negative"
                },
                {
                  label: "Record",
                  value: `${view.won}W – ${view.lost}L`,
                  detail: `${view.push} push · ${view.void} void`
                }
              ]}
            />
          </Box>
          <Box>
            <Typography color="text.secondary" sx={{ mb: 1 }} variant="overline">
              Estimated (model expectation at entry)
            </Typography>
            <KpiRow
              freshness={freshness.summary}
              items={[
                {
                  label: "Open positions",
                  value: String(view.openTrades),
                  detail: `${view.openStakedLabel} simulated stake, taker and maker`
                },
                {
                  label: "Expected P&L, open",
                  kind: "estimate",
                  value: view.openExpectedPnlLabel,
                  detail: "Contracts × EV per contract at entry.",
                  tone: (view.openExpectedPnlValue ?? 0) > 0 ? "positive" : "default"
                },
                {
                  label: "Expected P&L, settled",
                  kind: "estimate",
                  value: view.settledExpectedPnlLabel,
                  detail: "Compare with realized P&L to test the model.",
                  tone: "default"
                }
              ]}
            />
          </Box>

          <PerformanceBreakdown
            description="The taker buys at the observed ask. The maker rested simulated bids below it and was retired on 2026-11-15: many of its fills came on bids no fresh Pinnacle price had confirmed (flagged as stale-reference fills). The all-trades totals include both."
            groupHeader="Strategy"
            rows={view.breakdownByStrategy}
            title="By strategy"
          />

          <PerformanceChart points={view.series} />

          {tradeClv.data ? (
            <TradeClosingLinePanel
              freshness={freshness.tradeClv}
              methodologyVersion={tradeClv.data.methodology_version}
              minEvents={tradeClv.data.min_events_for_evidence}
              rows={toTradeClosingLineRows(tradeClv.data)}
            />
          ) : (
            <SourceNotice status={freshness.tradeClv} />
          )}

          <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" } }}>
            <PerformanceBreakdown
              description="Main lines are Pinnacle's primary market; alternate lines carry more margin and are judged separately."
              groupHeader="Reference line"
              rows={view.breakdownByLineSource}
              title="By reference line"
            />
            <PerformanceBreakdown rows={view.breakdownByLeague} title="By league" />
            <PerformanceBreakdown
              description="2.0.0 used proportional de-vig (mostly longshots); 2.1.0 requires profit under three de-vig methods; 2.2.0 also subtracts 0.5¢ of measured adverse drift."
              groupHeader="Version"
              rows={view.breakdownByStrategyVersion}
              title="By strategy version"
            />
            <PerformanceBreakdown
              description="Entries priced from a Pinnacle line that had been withdrawn are not evidence about the strategy."
              groupHeader="Entry"
              rows={view.breakdownByEntryAudit}
              title="By entry quality"
            />
          </Box>
        </>
      ) : null}
    </Box>
  );
}
