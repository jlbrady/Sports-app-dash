import { Box, Typography } from "@mui/material";

import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { PerformanceBreakdown } from "@/components/research/performance-breakdown";
import { PerformanceChart } from "@/components/research/performance-chart";
import { TradeClosingLinePanel } from "@/components/research/trade-closing-line-panel";
import { toPerformanceView, toRealizedPnlKpi, toTradeClosingLineRows } from "@/lib/research/adapter";
import {
  getHealth,
  getMakerOrders,
  getPerformanceSeries,
  getPerformanceSummary,
  getTradeClosingLine
} from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchPerformancePage() {
  const [summary, series, health, tradeClv, makerOrders] = await Promise.all([
    getPerformanceSummary(),
    getPerformanceSeries(),
    getHealth(),
    getTradeClosingLine(),
    getMakerOrders()
  ]);
  const makerCounts = makerOrders.data?.counts_by_status ?? null;

  const view = summary.data ? toPerformanceView(summary.data, series.data ?? []) : null;

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        error={summary.error ?? series.error}
        fetchedAt={summary.fetchedAt}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        source={summary.source}
      />

      {view && summary.data ? (
        <>
          <Box>
            <Typography color="text.secondary" sx={{ mb: 1 }} variant="overline">
              Realized (settled by Kalshi)
            </Typography>
            <KpiRow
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
            description="Two independent experiments: the taker buys at the observed ask; the maker rests simulated bids below it and pays the lower maker fee. The headline totals above include both."
            groupHeader="Strategy"
            rows={view.breakdownByStrategy}
            title="By strategy"
          />

          {makerCounts ? (
            <Box>
              <Typography color="text.secondary" sx={{ mb: 1 }} variant="overline">
                Maker orders (simulated, never sent to Kalshi)
              </Typography>
              <KpiRow
                items={[
                  {
                    label: "Resting",
                    value: String(makerCounts.resting ?? 0),
                    detail: "Bids currently waiting below the ask."
                  },
                  {
                    label: "Filled",
                    value: String(makerCounts.filled ?? 0),
                    detail: "A trade printed below the bid, or the ask crossed it."
                  },
                  {
                    label: "Cancelled",
                    value: String(makerCounts.cancelled ?? 0),
                    detail: "Profit at the bid fell to the 0.5¢ margin."
                  },
                  {
                    label: "Expired",
                    value: String(makerCounts.expired ?? 0),
                    detail: "The game started while the bid rested."
                  },
                  {
                    label: "Fill rate",
                    value:
                      makerOrders.data?.fill_rate === null || makerOrders.data?.fill_rate === undefined
                        ? "—"
                        : `${(makerOrders.data.fill_rate * 100).toFixed(1)}%`,
                    detail: "Filled ÷ (filled + cancelled + expired)."
                  }
                ]}
              />
            </Box>
          ) : null}

          <PerformanceChart points={view.series} />

          {tradeClv.data ? (
            <TradeClosingLinePanel
              minEvents={tradeClv.data.min_events_for_evidence}
              rows={toTradeClosingLineRows(tradeClv.data)}
            />
          ) : (
            <Typography color="text.secondary" variant="body2">
              Paper-trade closing-line value unavailable: {tradeClv.error}
            </Typography>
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
