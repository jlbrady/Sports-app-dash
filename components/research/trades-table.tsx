"use client";

import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import {
  Box,
  Chip,
  Collapse,
  IconButton,
  MenuItem,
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
import { Fragment, useMemo, useState } from "react";

import { SortableHeader, useTableSort } from "@/components/sortable";

import { EmptyState, Section } from "@/components/research/section";
import type { TradeView } from "@/lib/research/types";
import { sortTrades } from "@/lib/research/adapter";
import { SourceNotice } from "@/components/research/source-notice";
import type { SourceStatus } from "@/lib/research/freshness";

/** Entries flagged invalid after the fact (entry_audit), with the reason shown on hover. */
const INVALID_ENTRY_NOTE: Record<string, string | undefined> = {
  "Withdrawn line": "Priced from a Pinnacle line that had been withdrawn; the fair value was invalid.",
  "Stale-reference fill":
    "Retired maker strategy: the bid had gone over 120 s without a fresh Pinnacle price when it filled."
};

const NUM = { fontVariantNumeric: "tabular-nums", textAlign: "right", whiteSpace: "nowrap" } as const;

function toneColor(value: number | null) {
  if (value === null || value === 0) return "text.primary";
  return value > 0 ? "success.main" : "error.main";
}

function EventCell({ trade }: { trade: TradeView }) {
  return (
    <Box sx={{ minWidth: 220 }}>
      <Typography sx={{ fontWeight: 600 }} variant="body2">
        {trade.eventName}
      </Typography>
      <Typography color="text.secondary" variant="caption">
        {trade.league} · {trade.marketLabel} · {trade.selectionLabel}
      </Typography>
    </Box>
  );
}

function Details({ trade }: { trade: TradeView }) {
  const facts: Array<[string, string]> = [
    ["Entry quote", `${trade.entryObservedAtEt} · ${trade.entrySourceLabel} · ${trade.entryQuoteAge}`],
    ["Liquidity at entry", trade.entryLiquidityLabel],
    ["Execution", trade.executionAssumptionLabel],
    ["Fees", trade.entryFeesLabel],
    ["Strategy", trade.strategyLabel],
    ["Settlement", `${trade.settlementStatusLabel} · ${trade.settlementSourceLabel}`],
    ["Trade id", trade.id]
  ];

  if (trade.settlementNote) {
    facts.splice(6, 0, ["Settlement note", trade.settlementNote]);
  }

  return (
    <Box
      component="dl"
      sx={{
        display: "grid",
        gap: 0.75,
        gridTemplateColumns: { xs: "1fr", sm: "160px minmax(0, 1fr)" },
        m: 0,
        px: 2,
        py: 1.5
      }}
    >
      {facts.map(([label, value]) => (
        <Fragment key={label}>
          <Typography color="text.secondary" component="dt" variant="caption">
            {label}
          </Typography>
          <Typography component="dd" sx={{ m: 0, overflowWrap: "anywhere" }} variant="body2">
            {value}
          </Typography>
        </Fragment>
      ))}
    </Box>
  );
}

function Stat({ label, value, color, italic }: { label: string; value: string; color?: string; italic?: boolean }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography color="text.secondary" sx={{ display: "block" }} variant="caption">
        {label}
      </Typography>
      <Typography sx={{ color, fontStyle: italic ? "italic" : "normal", fontWeight: 600 }} variant="body2">
        {value}
      </Typography>
    </Box>
  );
}

/** Small screens: one card per trade instead of a ten-column table. */
function TradeCards({ trades, settled }: { trades: TradeView[]; settled: boolean }) {
  return (
    <Box sx={{ display: { xs: "block", md: "none" } }}>
      {trades.map((trade) => (
        <Box key={trade.id} sx={{ borderBottom: 1, borderColor: "divider", px: 2, py: 1.5 }}>
          <Stack direction="row" gap={1} justifyContent="space-between">
            <EventCell trade={trade} />
            <Chip
              label={settled ? trade.statusLabel : trade.lineSourceLabel.replace(" line", "")}
              size="small"
              sx={{ flexShrink: 0 }}
              variant="outlined"
            />
          </Stack>
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(3, minmax(0, 1fr))", mt: 1 }}>
            <Stat label="Entry ask" value={trade.entryAskLabel} />
            {settled ? (
              <>
                <Stat italic label="Exp. P&L" value={trade.expectedPnlLabel} />
                <Stat color={toneColor(trade.netPnlValue)} label="Realized" value={trade.netPnlLabel} />
              </>
            ) : (
              <>
                <Stat color={toneColor(trade.evPerContractValue)} label="EV / ct" value={trade.evPerContractLabel} />
                <Stat color={toneColor(trade.expectedPnlValue)} italic label="Exp. P&L" value={trade.expectedPnlLabel} />
              </>
            )}
          </Box>
          <Typography color="text.secondary" sx={{ display: "block", mt: 0.75 }} variant="caption">
            {settled ? `Settled ${trade.closedAtEt ?? "—"}` : `Starts ${trade.startsAtEt}`}
            {trade.settlementStatus === "unresolved" ? " · Unresolved" : ""}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function ExpandCell({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <TableCell padding="checkbox">
      <IconButton aria-expanded={open} aria-label={open ? "Hide details" : "Show details"} onClick={onToggle} size="small">
        {open ? <KeyboardArrowDownIcon fontSize="small" /> : <KeyboardArrowRightIcon fontSize="small" />}
      </IconButton>
    </TableCell>
  );
}

function OpenPositions({ trades: rows }: { trades: TradeView[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const { rows: trades, sort, onSort } = useTableSort(rows, {
    event: (t) => `${t.eventName} ${t.marketLabel} ${t.selectionLabel}`,
    book: (t) => t.bookLabel,
    starts: (t) => (t.startsAtIso ? Date.parse(t.startsAtIso) : null),
    ask: (t) => t.entryAskLabel,
    contracts: (t) => t.quantityLabel,
    fee: (t) => t.feePerContractLabel,
    ev: (t) => t.evPerContractValue,
    expected: (t) => t.expectedPnlValue,
    line: (t) => t.lineSourceLabel,
    opened: (t) => Date.parse(t.openedAtIso)
  }, { key: "opened", direction: "desc" });
  const head = { sort, onSort };

  if (trades.length === 0) {
    return (
      <EmptyState
        detail="A position opens when a fresh, liquid pregame ask has positive expected profit after the fee."
        title="No open positions"
      />
    );
  }

  return (
    <>
    <TradeCards settled={false} trades={trades} />
    <TableContainer sx={{ display: { xs: "none", md: "block" }, overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell padding="checkbox" />
            <SortableHeader id="event" {...head}>Event · market · selection</SortableHeader>
            <SortableHeader id="book" {...head}>Book</SortableHeader>
            <SortableHeader id="starts" {...head}>Starts</SortableHeader>
            <SortableHeader id="ask" sx={NUM} {...head}>Entry ask</SortableHeader>
            <SortableHeader id="contracts" sx={NUM} {...head}>Contracts</SortableHeader>
            <SortableHeader id="fee" sx={NUM} {...head}>Fee / ct</SortableHeader>
            <SortableHeader id="ev" sx={NUM} {...head}>EV / ct</SortableHeader>
            <SortableHeader id="expected" sx={NUM} {...head}>Exp. P&amp;L</SortableHeader>
            <SortableHeader id="line" {...head}>Line</SortableHeader>
            <SortableHeader id="opened" {...head}>Opened</SortableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {trades.map((trade) => {
            const open = expanded === trade.id;
            return (
              <Fragment key={trade.id}>
                <TableRow hover sx={{ "& > td": { borderBottom: open ? 0 : undefined } }}>
                  <ExpandCell onToggle={() => setExpanded(open ? null : trade.id)} open={open} />
                  <TableCell>
                    <EventCell trade={trade} />
                  </TableCell>
                  <TableCell>
                    <Chip label={trade.bookLabel} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{trade.startsAtEt}</TableCell>
                  <TableCell sx={NUM}>{trade.entryAskLabel}</TableCell>
                  <TableCell sx={NUM}>{trade.quantityLabel}</TableCell>
                  <TableCell sx={NUM}>{trade.feePerContractLabel}</TableCell>
                  <TableCell sx={{ ...NUM, color: toneColor(trade.evPerContractValue) }}>
                    {trade.evPerContractLabel}
                  </TableCell>
                  <TableCell sx={{ ...NUM, color: toneColor(trade.expectedPnlValue), fontStyle: "italic" }}>
                    {trade.expectedPnlLabel}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {trade.isBestVenue ? (
                      <Chip color="secondary" label="Best venue" size="small" sx={{ mr: 0.75 }} variant="outlined" />
                    ) : null}
                    {trade.strategyKind === "Maker" ? (
                      <Chip color="info" label="Maker" size="small" sx={{ mr: 0.75 }} variant="outlined" />
                    ) : null}
                    {trade.strategyKind === "Research" ? (
                      <Chip color="warning" label="Research" size="small" sx={{ mr: 0.75 }} variant="outlined" />
                    ) : null}
                    <Chip
                      color={INVALID_ENTRY_NOTE[trade.lineSourceLabel] ? "warning" : "default"}
                      label={trade.lineSourceLabel}
                      size="small"
                      title={INVALID_ENTRY_NOTE[trade.lineSourceLabel]}
                      variant={trade.lineSourceLabel === "Main line" ? "outlined" : "filled"}
                    />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {trade.openedAtEt}
                    {trade.settlementStatus === "unresolved" ? (
                      <Chip color="warning" label="Unresolved" size="small" sx={{ ml: 1 }} variant="outlined" />
                    ) : null}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell colSpan={11} sx={{ p: 0 }}>
                    <Collapse in={open} unmountOnExit>
                      <Details trade={trade} />
                    </Collapse>
                  </TableCell>
                </TableRow>
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
    </>
  );
}

const RESULT_COLOR: Record<string, "success" | "error" | "default"> = {
  won: "success",
  lost: "error"
};

function SettledTrades({ trades: rows }: { trades: TradeView[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const { rows: trades, sort, onSort } = useTableSort(rows, {
    event: (t) => `${t.eventName} ${t.marketLabel} ${t.selectionLabel}`,
    book: (t) => t.bookLabel,
    result: (t) => t.statusLabel,
    ask: (t) => t.entryAskLabel,
    stake: (t) => t.stakeLabel,
    expected: (t) => t.expectedPnlValue,
    realized: (t) => t.netPnlValue,
    line: (t) => t.lineSourceLabel,
    settled: (t) => (t.closedAtIso ? Date.parse(t.closedAtIso) : null)
  }, { key: "settled", direction: "desc" });
  const head = { sort, onSort };

  if (trades.length === 0) {
    return (
      <EmptyState
        detail="Results appear once the venue publishes a final result for a position's market (ProphetX: the matching Kalshi contract)."
        title="No settled trades yet"
      />
    );
  }

  return (
    <>
    <TradeCards settled trades={trades} />
    <TableContainer sx={{ display: { xs: "none", md: "block" }, overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell padding="checkbox" />
            <SortableHeader id="event" {...head}>Event · market · selection</SortableHeader>
            <SortableHeader id="book" {...head}>Book</SortableHeader>
            <SortableHeader id="result" {...head}>Result</SortableHeader>
            <SortableHeader id="ask" sx={NUM} {...head}>Entry ask</SortableHeader>
            <SortableHeader id="stake" sx={NUM} {...head}>Stake</SortableHeader>
            <SortableHeader id="expected" sx={NUM} {...head}>Exp. P&amp;L at entry</SortableHeader>
            <SortableHeader id="realized" sx={NUM} {...head}>Realized P&amp;L</SortableHeader>
            <SortableHeader id="line" {...head}>Line</SortableHeader>
            <SortableHeader id="settled" {...head}>Settled</SortableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {trades.map((trade) => {
            const open = expanded === trade.id;
            return (
              <Fragment key={trade.id}>
                <TableRow hover sx={{ "& > td": { borderBottom: open ? 0 : undefined } }}>
                  <ExpandCell onToggle={() => setExpanded(open ? null : trade.id)} open={open} />
                  <TableCell>
                    <EventCell trade={trade} />
                  </TableCell>
                  <TableCell>
                    <Chip label={trade.bookLabel} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell>
                    <Chip color={RESULT_COLOR[trade.status] ?? "default"} label={trade.statusLabel} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell sx={NUM}>{trade.entryAskLabel}</TableCell>
                  <TableCell sx={NUM}>{trade.stakeLabel}</TableCell>
                  <TableCell sx={{ ...NUM, color: "text.secondary", fontStyle: "italic" }}>
                    {trade.expectedPnlLabel}
                  </TableCell>
                  <TableCell sx={{ ...NUM, color: toneColor(trade.netPnlValue), fontWeight: 600 }}>
                    {trade.netPnlLabel}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{trade.lineSourceLabel}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{trade.closedAtEt ?? "—"}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell colSpan={10} sx={{ p: 0 }}>
                    <Collapse in={open} unmountOnExit>
                      <Details trade={trade} />
                    </Collapse>
                  </TableCell>
                </TableRow>
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
    </>
  );
}

export function TradesTable({ trades, freshness }: { trades: TradeView[]; freshness?: SourceStatus }) {
  const [league, setLeague] = useState("ALL");
  const [line, setLine] = useState("ALL");
  const [strategy, setStrategy] = useState("ALL");
  const leagues = useMemo(() => Array.from(new Set(trades.map((trade) => trade.league))).sort(), [trades]);
  const filtered = trades.filter(
    (trade) =>
      (league === "ALL" || trade.league === league) &&
      (line === "ALL" || trade.lineSourceLabel === line) &&
      (strategy === "ALL" || trade.strategyKind === strategy)
  );
  const open = filtered
    .filter((trade) => trade.status === "open")
    .sort((a, b) => (a.startsAtIso ?? "").localeCompare(b.startsAtIso ?? ""));
  // Newest settlement first, by timestamp (bug hunt M10: the ET display text sorted
  // "Nov 9" after "Nov 30").
  const settled = sortTrades(filtered.filter((trade) => trade.status !== "open"), "desc");

  const filters = (
    <Stack direction="row" gap={1.5} sx={{ flexWrap: "wrap" }}>
      <TextField label="Strategy" onChange={(event) => setStrategy(event.target.value)} select size="small" sx={{ minWidth: 150 }} value={strategy}>
        <MenuItem value="ALL">All strategies</MenuItem>
        <MenuItem value="Taker">Taker (buys at the ask)</MenuItem>
        <MenuItem value="Maker">Maker (resting bids)</MenuItem>
        <MenuItem value="Best venue">Best venue ($10, any book)</MenuItem>
        <MenuItem value="Research">Pinnacle-led (research)</MenuItem>
      </TextField>
      <TextField label="League" onChange={(event) => setLeague(event.target.value)} select size="small" sx={{ minWidth: 130 }} value={league}>
        <MenuItem value="ALL">All leagues</MenuItem>
        {leagues.map((value) => (
          <MenuItem key={value} value={value}>
            {value}
          </MenuItem>
        ))}
      </TextField>
      <TextField label="Reference line" onChange={(event) => setLine(event.target.value)} select size="small" sx={{ minWidth: 150 }} value={line}>
        <MenuItem value="ALL">All lines</MenuItem>
        <MenuItem value="Main line">Main line</MenuItem>
        <MenuItem value="Alternate line">Alternate line</MenuItem>
        <MenuItem value="Withdrawn line">Withdrawn line (invalid)</MenuItem>
        <MenuItem value="Stale-reference fill">Stale-reference fill (invalid)</MenuItem>
      </TextField>
    </Stack>
  );

  return (
    <Stack spacing={3} sx={{ minWidth: 0 }}>
      <Section
        action={filters}
        description="Simulated entries assumed filled at the observed ask: $10 for every strategy (best-venue positions opened before Dec 2 were $1). EV and expected P&L are model estimates, not results."
        flush
        notice={freshness ? <SourceNotice status={freshness} /> : undefined}
        title={`Open positions (${open.length})`}
      >
        <OpenPositions trades={open} />
      </Section>
      <Section
        description="Settled only from the venue's final result (ProphetX publishes none: the matching Kalshi contract). Realized P&L includes the fee (ProphetX: 2% of net winnings)."
        flush
        title={`Settled (${settled.length})`}
      >
        <SettledTrades trades={settled} />
      </Section>
    </Stack>
  );
}
