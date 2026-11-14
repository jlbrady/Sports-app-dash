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
  const [sport, setSport] = useState("ALL");
  const [league, setLeague] = useState("ALL");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");

  const rows = useMemo(() => {
    const filtered = trades.filter(
      (trade) =>
        (status === "ALL" || trade.status === status) &&
        (sport === "ALL" || trade.sport === sport) &&
        (league === "ALL" || trade.league === league)
    );

    return sortTrades(filtered, direction);
  }, [trades, status, sport, league, direction]);

  const sports = Array.from(new Set(trades.map((trade) => trade.sport))).sort();
  const leagues = Array.from(
    new Set(
      trades
        .filter((trade) => sport === "ALL" || trade.sport === sport)
        .map((trade) => trade.league)
    )
  ).sort();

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
            Paper trades · Demo
          </Typography>
          <Typography variant="h6">
            {rows.length} of {trades.length} trades
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 640 }} variant="body2">
            Simulated positions only. Realized P&amp;L appears after settlement.
          </Typography>
        </Stack>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          gap={1.5}
          sx={{ alignSelf: { lg: "flex-start" }, flexWrap: { sm: "wrap" } }}
        >
          <TextField
            label="Sport"
            onChange={(event) => {
              setSport(event.target.value);
              setLeague("ALL");
            }}
            select
            size="small"
            sx={{ minWidth: { xs: 0, sm: 150 }, width: { xs: "100%", sm: "auto" } }}
            value={sport}
          >
            <MenuItem value="ALL">All sports</MenuItem>
            {sports.map((value) => (
              <MenuItem key={value} value={value}>
                {value}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="League"
            onChange={(event) => setLeague(event.target.value)}
            select
            size="small"
            sx={{ minWidth: { xs: 0, sm: 140 }, width: { xs: "100%", sm: "auto" } }}
            value={league}
          >
            <MenuItem value="ALL">All leagues</MenuItem>
            {leagues.map((value) => (
              <MenuItem key={value} value={value}>
                {value}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Status"
            onChange={(event) => setStatus(event.target.value as DemoTradeStatus | "ALL")}
            select
            size="small"
            sx={{ minWidth: { xs: 0, sm: 160 }, width: { xs: "100%", sm: "auto" } }}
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
            sx={{ minWidth: { xs: 0, sm: 170 }, width: { xs: "100%", sm: "auto" } }}
            value={direction}
          >
            <MenuItem value="desc">Newest first</MenuItem>
            <MenuItem value="asc">Oldest first</MenuItem>
          </TextField>
        </Stack>
      </Stack>

      <Alert severity="info" sx={{ borderRadius: 0 }} variant="outlined">
        Paper Trading / Demo — {openRisk > 0 ? `$${openRisk.toLocaleString("en-US")} of paper stake is currently open. ` : ""}
        An observed quote is not a confirmed fill; entries use the execution assumption shown below.
        No real money, venue orders or wagering.
      </Alert>

      <TableContainer sx={{ maxHeight: 720, maxWidth: "100%", overflowX: "auto" }}>
        <Table aria-label="Paper trades. Scroll horizontally for all columns." size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Trade</TableCell>
              <TableCell>Market / event</TableCell>
              <TableCell>Observed entry</TableCell>
              <TableCell>Assumed fill</TableCell>
              <TableCell align="right">Est. EV at entry</TableCell>
              <TableCell>Settlement evidence</TableCell>
              <TableCell align="right">Realized paper P&amp;L</TableCell>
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
                    {trade.strategyLabel} · opened {trade.openedAtEt}
                  </Typography>
                  <Typography color="text.secondary" variant="caption" sx={{ display: "block" }}>
                    {trade.sport} · {trade.league} · {trade.environmentLabel} data
                  </Typography>
                </TableCell>
                <TableCell sx={{ minWidth: 220 }}>
                  <Typography variant="body2">{trade.eventName}</Typography>
                  <Typography variant="body2">{trade.marketLabel}</Typography>
                  <Typography color="text.secondary" variant="caption">
                    {trade.selectionLabel}
                  </Typography>
                </TableCell>
                <TableCell sx={{ minWidth: 190 }}>
                  <Typography variant="body2">{trade.entryObservedAtEt}</Typography>
                  <Typography color="text.secondary" variant="caption">
                    {trade.entrySourceLabel} · {trade.entryQuoteAge}
                  </Typography>
                  <Typography
                    color="text.secondary"
                    sx={{ display: "block" }}
                    variant="caption"
                  >
                    {trade.entryLiquidityLabel}
                  </Typography>
                </TableCell>
                <TableCell sx={{ minWidth: 210 }}>
                  <Typography variant="body2">
                    {trade.stakeLabel} at {trade.entryPricePercent}
                  </Typography>
                  <Typography color="text.secondary" variant="caption">
                    {trade.executionAssumptionLabel}
                  </Typography>
                  <Typography
                    color="text.secondary"
                    sx={{ display: "block" }}
                    variant="caption"
                  >
                    {trade.entryFeesLabel}
                  </Typography>
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ fontFamily: "var(--font-mono)", minWidth: 130 }}
                >
                  {trade.entryExpectedReturnPercent}
                  <Typography color="text.secondary" variant="caption" sx={{ display: "block" }}>
                    estimate
                  </Typography>
                </TableCell>
                <TableCell sx={{ minWidth: 220 }}>
                  <Chip
                    color={
                      trade.settlementStatus === "resolved"
                        ? "success"
                        : trade.settlementStatus === "unresolved"
                          ? "error"
                          : "default"
                    }
                    label={trade.settlementStatusLabel}
                    size="small"
                    variant="outlined"
                  />
                  <Typography sx={{ mt: 0.5 }} variant="body2">
                    {trade.settlementLabel}
                  </Typography>
                  <Typography color="text.secondary" variant="caption">
                    {trade.settlementSourceLabel} · {trade.settlementObservedAtEt}
                  </Typography>
                  {trade.settlementNote ? (
                    <Typography
                      color="text.secondary"
                      sx={{ display: "block" }}
                      variant="caption"
                    >
                      {trade.settlementNote}
                    </Typography>
                  ) : null}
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
                  {trade.netPnlLabel}
                  <Typography color="text.secondary" variant="caption" sx={{ display: "block" }}>
                    {trade.settlementStatus === "resolved" ? "after settlement" : "not realized"}
                  </Typography>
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
