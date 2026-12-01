import { Stack, Typography } from "@mui/material";

import { LiveDashboard } from "@/components/live/live-dashboard";

export const dynamic = "force-dynamic";

/**
 * Real-money trading (backend docs/LIVE_TRADING.md): the switch's state, the safety gates,
 * today's use of the limits, positions, orders and the control log. Paper trading is on the
 * Research pages and keeps running whatever this page shows.
 */
export default function LivePage() {
  return (
    <Stack spacing={2.5} sx={{ minWidth: 0 }}>
      <Stack component="header" spacing={0.5}>
        <Typography component="h1" sx={{ fontWeight: 700 }} variant="h5">
          Live trading
        </Typography>
        <Typography color="text.secondary" variant="body2">
          Real Kalshi orders mirrored from the paper strategy, inside hard limits. Paper trading
          always keeps running.
        </Typography>
      </Stack>
      <LiveDashboard />
    </Stack>
  );
}
