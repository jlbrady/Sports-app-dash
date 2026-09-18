import { Box } from "@mui/material";

import { DataSourcePanel } from "@/components/research/data-source-panel";
import { TradesTable } from "@/components/research/trades-table";
import { toHealthView, toTradeView } from "@/lib/research/adapter";
import { getDemoTrades, getHealth } from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchTradesPage() {
  const [trades, health] = await Promise.all([getDemoTrades(), getHealth()]);
  const views = trades.data.map(toTradeView);

  return (
    <Box
      sx={{
        display: "grid",
        gap: 3,
        gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 2.4fr) minmax(320px, 0.75fr)" }
      }}
    >
      <TradesTable trades={views} />

      <DataSourcePanel
        baseUrl={trades.baseUrl}
        error={trades.error}
        generatedAt={trades.generatedAt}
        health={health.data ? toHealthView(health.data) : null}
        source={trades.source}
      />
    </Box>
  );
}
