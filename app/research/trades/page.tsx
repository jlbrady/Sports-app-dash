import { Box } from "@mui/material";

import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { TradesTable } from "@/components/research/trades-table";
import { formatCurrency, toRealizedPnlKpi, toTradeView, worstSource } from "@/lib/research/adapter";
import { getDemoTrades, getHealth, getPerformanceSummary } from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchTradesPage() {
  const [trades, summary, health] = await Promise.all([getDemoTrades(), getPerformanceSummary(), getHealth()]);
  const views = (trades.data?.items ?? []).map(toTradeView);
  const s = summary.data;

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        error={trades.error}
        fetchedAt={trades.fetchedAt}
        health={health.data}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        source={worstSource(trades.source, summary.source)}
      />
      <KpiRow
        items={[
          {
            label: "Open positions",
            value: s ? String(s.open_trades) : "—",
            detail: s ? `${formatCurrency(s.open_staked ?? 0)} simulated stake, taker and retired maker` : "Unavailable"
          },
          {
            label: "Expected P&L, open",
            kind: "estimate",
            value:
              s?.open_expected_net_pnl === null || s?.open_expected_net_pnl === undefined
                ? "—"
                : formatCurrency(s.open_expected_net_pnl, { signed: true }),
            detail: "Contracts × EV per contract at entry.",
            tone: (s?.open_expected_net_pnl ?? 0) > 0 ? "positive" : "default"
          },
          {
            label: "Settled",
            value: s ? `${s.wins}W – ${s.losses}L` : "—",
            detail: s ? `${s.closed_trades} trades · ${s.pushes} push · ${s.voids} void` : "Unavailable"
          },
          toRealizedPnlKpi({
            realizedNetPnl: s?.realized_net_pnl ?? null,
            closedTrades: s?.closed_trades ?? 0,
            source: summary.source
          })
        ]}
      />
      {trades.data ? <TradesTable trades={views} /> : null}
    </Box>
  );
}
