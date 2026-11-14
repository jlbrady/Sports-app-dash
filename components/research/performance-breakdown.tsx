import {
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";

import type { LeaguePerformanceView } from "@/lib/research/types";

export function PerformanceBreakdown({ rows }: { rows: LeaguePerformanceView[] }) {
  return (
    <Paper sx={{ borderRadius: "20px", overflow: "hidden" }}>
      <Stack spacing={0.75} sx={{ p: 2.25 }}>
        <Typography color="text.secondary" variant="overline">
          Backend-computed performance
        </Typography>
        <Typography variant="h6">Paper results by sport and league</Typography>
        <Typography color="text.secondary" variant="body2">
          Open positions are shown separately from realized results. Rows exist only for leagues
          with paper trades; no-data leagues are not interpreted as zero performance.
        </Typography>
      </Stack>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Sport / league</TableCell>
            <TableCell align="right">Trades</TableCell>
            <TableCell align="right">Open</TableCell>
            <TableCell align="right">W / L / Push / Void</TableCell>
            <TableCell align="right">Stake</TableCell>
            <TableCell align="right">Realized net P&amp;L</TableCell>
            <TableCell align="right">Return</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} sx={{ py: 3, textAlign: "center" }}>
                <Typography color="text.secondary" variant="body2">
                  No paper trades have been recorded by league yet.
                </Typography>
              </TableCell>
            </TableRow>
          ) : null}
          {rows.map((row) => (
            <TableRow key={`${row.sport}:${row.league}`}>
              <TableCell>
                <Typography variant="body2">{row.league}</Typography>
                <Typography color="text.secondary" variant="caption">
                  {row.sport}
                </Typography>
              </TableCell>
              <TableCell align="right">{row.totalTrades}</TableCell>
              <TableCell align="right">{row.openTrades}</TableCell>
              <TableCell align="right">
                {row.wins} / {row.losses} / {row.pushes} / {row.voids}
              </TableCell>
              <TableCell align="right">{row.totalStakeLabel}</TableCell>
              <TableCell
                align="right"
                sx={{
                  color:
                    row.realizedNetPnlValue > 0
                      ? "success.main"
                      : row.realizedNetPnlValue < 0
                        ? "error.main"
                        : "text.primary",
                  fontFamily: "var(--font-mono)"
                }}
              >
                {row.realizedNetPnlLabel}
              </TableCell>
              <TableCell align="right">{row.returnPercentLabel}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}
