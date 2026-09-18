"use client";

import {
  Alert,
  Chip,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import { useMemo, useState } from "react";

import { sortTrades } from "@/lib/research/adapter";
import type { DemoTradeStatus, TradeView } from "@/lib/research/types";

import { StatusChip } from "@/components/research/status-chip";

export function TradesTable({ trades }: { trades: TradeView[] }) {
  const [status, setStatus] = useState<DemoTradeStatus | "ALL">("ALL");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");

  const rows = useMemo(() => {
    const filtered = status === "ALL" ? trades : trades.filter((trade) => trade.status === status);

    return sortTrades(filtered, direction);
  }, [trades, status, direction]);

  const openRisk = trades
    .filter((trade) => trade.status === "open")
    .reduce((total, trade) => total + Number(trade.stakeLabel.replace(/[^0-9.]/g, "") || 0), 0);

  return (
    <Paper sx={{ borderRadius: "20px", overflow: "hidden" }}>
      <Stack
        direction={{ xs: "column", lg: "row" }}
        gap={2}
        justifyContent="space-between"
        sx={{ p: 2.25 }}
      >
        <Stack spacing={0.75}>
          <Typography color="text.secondary" variant="overline">
            Demo trades
          </Typography>
          <Typography variant="h6">
            {rows.length} of {trades.length} trades
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 640 }} variant="body2">
            Paper trades only. Stake, payout, gross and net P&amp;L are computed by the research
            backend; the dashboard formats them and never re-derives them.
          </Typography>
        </Stack>

        <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} sx={{ alignSelf: { lg: "flex-start" } }}>
          <TextField
            label="Status"
            onChange={(event) => setStatus(event.target.value as DemoTradeStatus | "ALL")}
            select
            size="small"
            sx={{ minWidth: 160 }}
            value={status}
          >
            <MenuItem value="ALL">All statuses</MenuItem>
            <MenuItem value="open">Open</MenuItem>
            <MenuItem value="won">Won</MenuItem>
            <MenuItem value="lost">Lost</MenuItem>
            <MenuItem value="push">Push</MenuItem>
            <MenuItem value="void">Void</MenuItem>
            <MenuItem value="closed">Closed</MenuItem>
          </TextField>

          <TextField
            label="Order"
            onChange={(event) => setDirection(event.target.value as "asc" | "desc")}
            select
            size="small"
            sx={{ minWidth: 170 }}
            value={direction}
          >
            <MenuItem value="desc">Newest first</MenuItem>
            <MenuItem value="asc">Oldest first</MenuItem>
          </TextField>
        </Stack>
      </Stack>

      <Alert severity="info" sx={{ borderRadius: 0 }} variant="outlined">
        Simulated only — {openRisk > 0 ? `$${openRisk.toLocaleString("en-US")} of paper stake is currently open. ` : ""}
        No real money, no venue orders, no wagering.
      </Alert>

      <TableContainer sx={{ maxHeight: 720 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Trade</TableCell>
              <TableCell>Event</TableCell>
              <TableCell>Market</TableCell>
              <TableCell align="right">Stake</TableCell>
              <TableCell align="right">Entry price</TableCell>
              <TableCell align="right">Entry EV</TableCell>
              <TableCell align="right">Settlement</TableCell>
              <TableCell align="right">Net P&amp;L</TableCell>
              <TableCell align="right">Return</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((trade) => (
              <TableRow hover key={trade.id}>
                <TableCell>
                  <Typography variant="body2" sx={{ fontFamily: "var(--font-mono)" }}>
                    {trade.id}
                  </Typography>
                  <Typography color="text.secondary" variant="caption">
                    {trade.strategyLabel} · {trade.openedAtEt}
                  </Typography>
                </TableCell>
                <TableCell sx={{ minWidth: 200 }}>{trade.eventName}</TableCell>
                <TableCell>
                  <Typography variant="body2">{trade.marketLabel}</Typography>
                  <Typography color="text.secondary" variant="caption">
                    {trade.selectionLabel}
                  </Typography>
                </TableCell>
                <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                  {trade.stakeLabel}
                </TableCell>
                <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                  {trade.entryPricePercent}
                </TableCell>
                <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                  {trade.entryExpectedReturnPercent}
                </TableCell>
                <TableCell align="right">{trade.settlementLabel}</TableCell>
                <TableCell
                  align="right"
                  sx={{
                    color:
                      trade.netPnlValue > 0
                        ? "success.main"
                        : trade.netPnlValue < 0
                          ? "error.main"
                          : "text.primary",
                    fontFamily: "var(--font-mono)"
                  }}
                >
                  {trade.netPnlLabel}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{
                    color:
                      trade.netPnlValue > 0
                        ? "success.main"
                        : trade.netPnlValue < 0
                          ? "error.main"
                          : "text.primary",
                    fontFamily: "var(--font-mono)"
                  }}
                >
                  {trade.returnPercentLabel}
                </TableCell>
                <TableCell>
                  <Stack alignItems="flex-start" spacing={0.5}>
                    <StatusChip label={trade.statusLabel} tone={trade.statusTone} />
                    {trade.closedAtEt ? (
                      <Typography color="text.secondary" variant="caption">
                        closed {trade.closedAtEt}
                      </Typography>
                    ) : (
                      <Chip label="open" size="small" variant="outlined" />
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
