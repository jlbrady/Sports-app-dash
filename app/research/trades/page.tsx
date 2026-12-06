import { Box } from "@mui/material";

import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { parseBook } from "@/lib/research/books";
import { sourceStatus } from "@/lib/research/freshness";
import { TradesTable } from "@/components/research/trades-table";
import { formatCurrency, toRealizedPnlKpi, toTradeView } from "@/lib/research/adapter";
import { getDemoTrades, getHealth, getPerformanceSummary } from "@/lib/research/service";
import { getViewerZone } from "@/lib/time-zone-server";

export const dynamic = "force-dynamic";

export default async function ResearchTradesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const book = parseBook((await searchParams).book);
  const zone = await getViewerZone();
  const [trades, summary, health] = await Promise.all([
    getDemoTrades(book),
    getPerformanceSummary(book),
    getHealth()
  ]);
  const views = (trades.data?.items ?? []).map((item) => toTradeView(item, zone));
  const s = summary.data;

  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <LiveStatus
        health={health.data}
        marketDataAt={health.data?.last_ingest_at?.owls_insight ?? null}
        sources={[
          sourceStatus("paper trades", trades),
          sourceStatus("performance summary", summary),
          sourceStatus("server health", health)
        ]}
      />
      <KpiRow
        freshness={sourceStatus("performance summary", summary)}
        items={[
          {
            label: "Open positions",
            value: s ? String(s.open_trades) : "—",
            detail: s ? `${formatCurrency(s.open_staked ?? 0)} simulated stake${book === "kalshi" ? ", taker and retired maker" : ""}` : "Unavailable"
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
      {trades.data ? <TradesTable
          freshness={sourceStatus("paper trades", trades)} trades={views} /> : null}
    </Box>
  );
}
