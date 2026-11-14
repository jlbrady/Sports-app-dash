import { Alert, Box, Paper, Stack, Typography } from "@mui/material";

import { DataSourcePanel } from "@/components/research/data-source-panel";
import { KpiRow } from "@/components/research/kpi-row";
import { PerformanceChart } from "@/components/research/performance-chart";
import { PerformanceBreakdown } from "@/components/research/performance-breakdown";
import { toHealthView, toPerformanceView, toRealizedPnlKpi } from "@/lib/research/adapter";
import {
  getHealth,
  getPerformanceSeries,
  getPerformanceSummary,
  getResearchEnvironment
} from "@/lib/research/service";

export const dynamic = "force-dynamic";

export default async function ResearchPerformancePage() {
  const [summary, series, health] = await Promise.all([
    getPerformanceSummary(),
    getPerformanceSeries(),
    getHealth()
  ]);

  const view = toPerformanceView(summary.data, series.data);
  const error = summary.error ?? series.error;

  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      {summary.source !== "python-api" || series.source !== "python-api" ? (
        <Alert severity="warning" variant="filled">
          Synthetic fixture data: the live research API is unavailable, so every figure on this page is
          labelled demo data and is not a paper-trading result.
        </Alert>
      ) : null}
      <KpiRow
        items={[
          {
            ...toRealizedPnlKpi({
              realizedNetPnl: summary.data.realized_net_pnl,
              closedTrades: summary.data.closed_trades,
              source: summary.source,
              environment: getResearchEnvironment()
            }),
            ...(summary.source === "python-api" && summary.data.closed_trades > 0
              ? { detail: `Settled simulated stake: ${view.totalStakeLabel}; estimated entry EV is excluded.` }
              : {})
          },
          {
            label: "Return on stake",
            value: view.returnPercentLabel,
            detail: "Backend-computed net P&L divided by total simulated stake.",
            tone: view.totalNetPnlValue >= 0 ? "positive" : "negative"
          },
          {
            label: "Open paper trades",
            value: String(view.openTrades),
            detail: `${view.settledTrades} settled trades in the reported window.`
          },
          {
            label: "Settled breakdown",
            value: `${view.won}W / ${view.lost}L`,
            detail: `${view.push} push · ${view.void} void · paper trades only.`,
            tone: view.won >= view.lost ? "positive" : "warning"
          }
        ]}
      />

      <Box
        sx={{
          display: "grid",
          gap: 3,
          gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 1.9fr) minmax(320px, 0.75fr)" }
        }}
      >
        <Box sx={{ display: "grid", gap: 3, alignContent: "start" }}>
          <PerformanceChart points={view.series} />
          <PerformanceBreakdown rows={view.breakdownByLeague} />

          <Paper sx={{ borderRadius: "20px", p: 2.25 }}>
            <Typography color="text.secondary" variant="overline">
              Reporting window
            </Typography>
            <Typography sx={{ mt: 0.4 }} variant="h6">
              {view.windowLabel}
            </Typography>
            <Stack direction="row" gap={2} sx={{ flexWrap: "wrap", mt: 1.25 }}>
              <Typography color="text.secondary" variant="body2">
                Won {view.won} · Lost {view.lost} · Push {view.push} · Void {view.void}
              </Typography>
            </Stack>
            <Typography color="text.secondary" sx={{ lineHeight: 1.7, mt: 1.25 }} variant="body2">
              P&amp;L, return and settlement values are computed by the Python backend. The dashboard
              sorts and formats them only — it never re-derives trade maths. Realized paper results
              are shown separately from estimates, and a winning sample does not validate an edge.
            </Typography>
          </Paper>
        </Box>

        <DataSourcePanel
          baseUrl={summary.baseUrl}
          error={error}
          generatedAt={summary.generatedAt}
          health={health.data ? toHealthView(health.data) : null}
          source={summary.source}
        />
      </Box>
    </Box>
  );
}
