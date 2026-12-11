"use client";

import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import {
  Alert,
  Box,
  Chip,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";
import { useState, type ReactNode } from "react";

import { Section } from "@/components/research/section";
import { SortableHeader, useTableSort } from "@/components/sortable";
import { BookDialog } from "@/components/live/book-dialog";
import { requestBook, useLiveStatus } from "@/components/live/use-live-status";
import { GUEST_HINT, useCanChange } from "@/components/viewer";
import { useTimeZone } from "@/components/time-zone";
import { zoneLabel } from "@/lib/time-zone";
import type { LiveOrderDto, LivePaperParityDto, LiveStatusDto } from "@/lib/live/types";
import {
  TOGGLE_META,
  VENUES,
  balanceView,
  betLabel,
  canSwitchOn,
  hasBookSwitches,
  contractLabel,
  eventLabel,
  filledLabel,
  lossUsedPercent,
  money,
  openPercent,
  orderStatusLabel,
  orderTone,
  parityLabel,
  priceCents,
  strategyLabel,
  toggleState,
  venueAlerts,
  venueLabel,
  venueState,
  type Tone,
  type VenueState
} from "@/lib/live/view";

const TONE_COLOR: Record<Tone, "success" | "error" | "warning" | "default"> = {
  good: "success",
  bad: "error",
  warn: "warning",
  neutral: "default"
};

const VENUE_STATE_COLOR: Record<VenueState, "success" | "warning" | "default" | "error"> = {
  trading: "success",
  paused: "warning",
  not_ready: "error",
  off: "default"
};

/** In the viewer's zone (server and browser agree, so no UTC on first render). */
function when(value: string | null | undefined, zone: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : `${date.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: zone })} ${zoneLabel(zone, date)}`;
}

function Tile({ label, value, sub, children }: { label: string; value: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <Paper sx={{ minWidth: 0, p: 2 }}>
      <Typography color="text.secondary" sx={{ fontSize: "0.72rem", letterSpacing: "0.08em", textTransform: "uppercase" }}>
        {label}
      </Typography>
      <Typography sx={{ fontSize: "1.5rem", fontWeight: 700, lineHeight: 1.3 }}>{value}</Typography>
      {sub ? (
        <Typography color="text.secondary" variant="caption">
          {sub}
        </Typography>
      ) : null}
      {children}
    </Paper>
  );
}

/** Small amounts read better in cents: +1.5¢; a dollar or more as money. */
function cents(value: string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1) return money(n, { signed: true });
  const text = `${Math.abs(n * 100).toFixed(1)}¢`;
  return n < 0 ? `−${text}` : n > 0 ? `+${text}` : text;
}

function ParitySection({ parity }: { parity: LivePaperParityDto }) {
  const zone = useTimeZone();
  const counts = parity.counts;
  const { rows, sort, onSort } = useTableSort(parity.items, {
    opened: (r) => (r.opened_at ? Date.parse(r.opened_at) : null),
    bet: (r) => r.bet_label ?? "",
    paper: (r) => r.paper_venue,
    live: (r) => parityLabel(r.outcome),
    reason: (r) => r.reason ?? ""
  }, { key: "opened", direction: "desc" });
  const head = { sort, onSort };
  return (
    <Section
      description={`Every ${parity.strategy_id} paper trade of the last ${parity.hours} h and what real money did with it. ${parity.note}`}
      flush
      title="Paper vs real money"
    >
      <Typography sx={{ px: 2.5, pb: 1 }} variant="body2">
        {counts.signals ?? 0} paper signals · {counts.ordered ?? 0} sent as real orders · {counts.skipped ?? 0} skipped by
        the executor · {counts.not_considered ?? 0} not mirrored{counts.pending ? ` · ${counts.pending} waiting` : ""}
      </Typography>
      {rows.length ? (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <SortableHeader id="opened" {...head}>Paper opened</SortableHeader>
                <SortableHeader id="bet" {...head}>Bet</SortableHeader>
                <SortableHeader id="paper" {...head}>Paper book · price</SortableHeader>
                <SortableHeader id="live" {...head}>Real money</SortableHeader>
                <SortableHeader id="reason" {...head}>Why</SortableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.demo_trade_id}>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{when(row.opened_at, zone)}</TableCell>
                  <TableCell sx={{ minWidth: 180 }}>
                    <Typography variant="body2">{row.bet_label ?? "—"}</Typography>
                    <Typography color="text.secondary" variant="caption">
                      {row.event_name ?? ""}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {venueLabel(row.paper_venue)} · {priceCents(row.paper_price)}
                  </TableCell>
                  <TableCell>
                    <Chip
                      color={row.outcome === "ordered" ? "success" : row.outcome === "skipped" ? "warning" : "default"}
                      label={row.live_venue ? `${parityLabel(row.outcome)} · ${venueLabel(row.live_venue)}` : parityLabel(row.outcome)}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Typography color="text.secondary" sx={{ maxWidth: 360 }} variant="caption">
                      {row.reason ?? (row.live_status === "filled" ? "filled" : "—")}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography color="text.secondary" sx={{ px: 2.5, py: 2 }} variant="body2">
          No paper signals in this window.
        </Typography>
      )}
    </Section>
  );
}

function OrdersTable({ rows: orders, empty }: { rows: LiveOrderDto[]; empty: string }) {
  const zone = useTimeZone();
  const { rows, sort, onSort } = useTableSort(orders, {
    sent: (r) => (r.submitted_at ? Date.parse(r.submitted_at) : null),
    book: (r) => venueLabel(r.venue),
    market: (r) => betLabel(r),
    expected: (r) => (r.expected_pnl == null ? null : Number(r.expected_pnl)),
    side: (r) => contractLabel(r),
    price: (r) => Number(r.contract_price),
    filled: (r) => Number(r.filled_count),
    cost: (r) => (Number(r.filled_count) > 0 ? Number(r.fill_cost ?? 0) + Number(r.fees ?? 0) : null),
    pnl: (r) => (r.net_pnl === null ? null : Number(r.net_pnl)),
    status: (r) => orderStatusLabel(r)
  }, { key: "sent", direction: "desc" });
  const head = { sort, onSort };
  if (!rows.length) {
    return (
      <Typography color="text.secondary" sx={{ px: 2.5, py: 2 }} variant="body2">
        {empty}
      </Typography>
    );
  }
  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <SortableHeader id="sent" {...head}>Sent</SortableHeader>
            <SortableHeader id="book" {...head}>Book</SortableHeader>
            <SortableHeader id="market" {...head}>Bet</SortableHeader>
            <SortableHeader id="side" {...head}>Side</SortableHeader>
            <SortableHeader align="right" id="price" {...head}>Price</SortableHeader>
            <SortableHeader align="right" id="filled" {...head}>Filled</SortableHeader>
            <SortableHeader align="right" id="cost" {...head}>Cost + fees</SortableHeader>
            <SortableHeader align="right" id="expected" {...head}>Exp. P&amp;L</SortableHeader>
            <SortableHeader align="right" id="pnl" {...head}>P&amp;L</SortableHeader>
            <SortableHeader id="status" {...head}>Status</SortableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.live_order_id}>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{when(row.submitted_at, zone)}</TableCell>
              <TableCell>{venueLabel(row.venue)}</TableCell>
              <TableCell sx={{ minWidth: 200 }}>
                <Typography sx={{ fontWeight: 600 }} variant="body2">
                  {betLabel(row)}
                </Typography>
                {row.event_name ? (
                  <Typography color="text.secondary" sx={{ display: "block" }} variant="caption">
                    {row.event_name}
                    {row.league ? ` · ${row.league}` : ""}
                  </Typography>
                ) : null}
                {row.bet_label ? (
                  <Typography
                    color="text.secondary"
                    sx={{ display: "block", fontFamily: "var(--font-mono)", fontSize: "0.68rem" }}
                    title="The book's own market id"
                  >
                    {row.ticker}
                  </Typography>
                ) : null}
              </TableCell>
              <TableCell>{contractLabel(row)}</TableCell>
              <TableCell align="right">{Number(row.contract_price).toFixed(2)}</TableCell>
              <TableCell align="right">{filledLabel(row)}</TableCell>
              <TableCell align="right">
                {Number(row.filled_count) > 0
                  ? `${money(row.fill_cost)} + ${money(row.fees)}${row.fills_reconciled ? "" : "*"}`
                  : "—"}
              </TableCell>
              <TableCell align="right" title="Contracts held × (fair − price − fee) at entry">
                {row.expected_pnl == null ? "—" : cents(row.expected_pnl)}
              </TableCell>
              <TableCell align="right">{money(row.net_pnl, { signed: true })}</TableCell>
              <TableCell>
                <Stack spacing={0.25}>
                  <Chip color={TONE_COLOR[orderTone(row)]} label={orderStatusLabel(row)} size="small" variant="outlined" />
                  {row.corrections?.length ? (
                    <Chip color="warning" label={`Re-graded ×${row.corrections.length}`} size="small" />
                  ) : null}
                  {row.error ? (
                    <Typography color="text.secondary" sx={{ maxWidth: 280 }} variant="caption">
                      {row.error}
                    </Typography>
                  ) : null}
                </Stack>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function VenuesSection({ status }: { status: LiveStatusDto }) {
  const multi = status.multi_venue;
  const totals = status.totals.by_venue ?? {};
  const counters = multi?.counters ?? {};
  const switches = hasBookSwitches(status);
  const canChange = useCanChange();
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function flip(venue: string, on: boolean) {
    setError(null);
    if (on) {
      setAsking(venue); // ON: site password first
      return;
    }
    setBusy(venue); // OFF: never asks for anything
    try {
      await requestBook(venue, false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : `Could not switch ${venueLabel(venue)} off`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Section
      description="Switch each book on or off for real money. Each signal goes to the switched-on book with the best expected profit at the live size. Switching a book on asks for the site password; switching it off never does."
      title="Books"
    >
      {switches && !canChange ? (
        <Typography color="text.secondary" sx={{ display: "block", mb: 1 }} variant="caption">
          {GUEST_HINT}
        </Typography>
      ) : null}
      <Typography sx={{ mb: 1.5 }} variant="body2">
        Strategy followed: <b>{strategyLabel(status)}</b>
        {multi?.version ? ` · engine ${multi.version}` : ""}
      </Typography>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" } }}>
        {VENUES.map((venue) => {
          const line = venueState(status, venue);
          const total = totals[venue];
          const balance = balanceView(status, venue);
          const on = Boolean(status.multi_venue?.venues?.[venue]?.switched_on);
          return (
            <Paper key={venue} sx={{ p: 1.5 }} variant="outlined">
              <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
                <Stack direction="row" sx={{ alignItems: "center", gap: 0.5 }}>
                  {switches ? (
                    <Switch
                      checked={on}
                      // Owner: OFF is always possible; ON only where the server can trade the book.
                      disabled={!canChange || busy === venue || (!on && !canSwitchOn(status, venue))}
                      slotProps={{ input: { "aria-label": `${venueLabel(venue)} real money` } }}
                      onChange={(event) => void flip(venue, event.target.checked)}
                      size="small"
                    />
                  ) : null}
                  <Typography sx={{ fontWeight: 700 }}>{venueLabel(venue)}</Typography>
                </Stack>
                <Chip color={VENUE_STATE_COLOR[line.state]} label={line.label} size="small" />
              </Stack>
              <Typography color="text.secondary" sx={{ display: "block", mt: 0.5 }} variant="caption">
                {line.detail}
              </Typography>
              {balance ? (
                <Box sx={{ mt: 0.75 }}>
                  <Typography variant="body2">
                    {balance.label}: <b>{balance.value}</b>
                    {balance.age ? (
                      <Typography color="text.secondary" component="span" variant="caption">
                        {" "}
                        · {balance.age}
                      </Typography>
                    ) : null}
                  </Typography>
                  {balance.lines.map((line) => (
                    <Typography color="text.secondary" key={line} sx={{ display: "block" }} variant="caption">
                      {line}
                    </Typography>
                  ))}
                  {balance.problem ? (
                    <Typography color="warning.main" sx={{ display: "block" }} variant="caption">
                      {balance.problem}
                    </Typography>
                  ) : null}
                </Box>
              ) : null}
              {total ? (
                <Typography sx={{ display: "block", mt: 0.75 }} variant="caption">
                  {total.orders} orders · {total.open} open · {total.settled} settled ·{" "}
                  {money(total.net_pnl, { signed: true })}
                  {total.regraded ? ` · ${total.regraded} re-graded` : ""}
                </Typography>
              ) : null}
            </Paper>
          );
        })}
      </Box>
      {error ? (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      ) : null}
      <BookDialog book={asking} onClose={() => setAsking(null)} status={status} />
      {multi?.active ? (
        <Typography color="text.secondary" sx={{ display: "block", mt: 1.5 }} variant="caption">
          Since the executor started: {counters.orders_filled ?? 0} filled · {counters.orders_no_fill ?? 0} not filled ·{" "}
          {counters.skipped ?? 0} skipped ({counters.skipped_price_moved ?? 0} price moved) ·{" "}
          {counters.unknown_found ?? 0} unclear orders found · {counters.regraded ?? 0} re-grades
          {multi.last_error ? ` · last error: ${multi.last_error}` : ""}
        </Typography>
      ) : null}
    </Section>
  );
}

export function LiveDashboard() {
  const { status, error, loading } = useLiveStatus(10_000);

  if (loading && !status) {
    return (
      <Stack spacing={2}>
        <Skeleton height={110} variant="rounded" />
        <Skeleton height={120} variant="rounded" />
        <Skeleton height={260} variant="rounded" />
      </Stack>
    );
  }
  if (!status) {
    return <Alert severity="error">Live trading status is unavailable: {error}</Alert>;
  }
  return <LiveView error={error} status={status} />;
}

export function LiveView({ status, error }: { status: LiveStatusDto; error: string | null }) {
  const zone = useTimeZone();
  const state = toggleState(status);
  const live = state !== "paper";
  const pnlToday = Number(status.today.realized_pnl);

  return (
    <Stack spacing={2.5} sx={{ minWidth: 0 }}>
      {error ? <Alert severity="warning">Showing the last known state: {error}</Alert> : null}
      {venueAlerts(status, Date.now(), zone).map((alert) => (
        <Alert key={alert.venue} severity={alert.severity} variant={alert.severity === "info" ? "outlined" : "standard"}>
          <Typography sx={{ fontWeight: 700 }} variant="body2">
            {alert.title}
          </Typography>
          <Typography variant="body2">{alert.body}</Typography>
        </Alert>
      ))}

      <Paper
        sx={{
          borderLeft: 6,
          borderLeftColor: live ? "error.main" : "primary.main",
          p: { xs: 2, md: 2.5 }
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ justifyContent: "space-between" }}>
          <Box>
            <Typography sx={{ fontWeight: 700 }} variant="h6">
              {live ? "Real money is ON" : "Real money is OFF — paper trading only"}
            </Typography>
            <Typography color="text.secondary" variant="body2">
              {TOGGLE_META[state].hint}{" "}
              {status.control.armed
                ? `Switched on ${when(status.control.armed_at, zone)} by ${status.control.armed_by ?? "unknown"}.`
                : status.control.reason
                  ? `Last change: ${status.control.reason}${status.control.changed_at ? ` (${when(status.control.changed_at, zone)})` : ""}.`
                  : ""}
            </Typography>
          </Box>
          <Typography color="text.secondary" sx={{ whiteSpace: "nowrap" }} variant="caption">
            Use the Paper / Live switch at the top of the page.
          </Typography>
        </Stack>
        {state === "live_blocked" ? (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            Switched on, but no orders can be sent: {status.can_arm_reason}
          </Alert>
        ) : null}
      </Paper>

      <Box
        sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(3, 1fr)", lg: "repeat(5, 1fr)" } }}
      >
        <Tile
          // The backend's day runs 00:00–24:00 UTC; shown by its reset time in the viewer's zone.
          label="Today"
          sub={`${status.today.orders_sent} orders sent · resets ${when(status.today.resets_at, zone)}`}
          value={
            <Box component="span" sx={{ color: pnlToday < 0 ? "error.main" : pnlToday > 0 ? "success.main" : undefined }}>
              {money(status.today.realized_pnl, { signed: true })}
            </Box>
          }
        />
        <Tile
          label="Daily loss limit"
          sub={
            status.today.loss_limit_reached
              ? `Reached: no new orders until ${when(status.today.resets_at, zone)}`
              : `${money(status.today.loss_remaining)} of ${money(status.limits.max_daily_loss)} left`
          }
          value={money(status.today.loss_used)}
        >
          <LinearProgress
            color={status.today.loss_limit_reached ? "error" : "warning"}
            sx={{ borderRadius: 1, height: 6, mt: 1 }}
            value={lossUsedPercent(status)}
            variant="determinate"
          />
        </Tile>
        <Tile
          label="Open positions"
          sub={`worst case ${money(status.exposure.worst_case_loss)} at risk`}
          value={`${status.exposure.open_positions} / ${status.exposure.max_open_positions}`}
        >
          <LinearProgress sx={{ borderRadius: 1, height: 6, mt: 1 }} value={openPercent(status)} variant="determinate" />
        </Tile>
        <Tile
          label="Open expected P&L"
          sub={`on ${money(status.exposure.open_cost)} staked · fair − price − fee at entry`}
          value={
            status.exposure.open_expected_pnl == null ? "—" : money(status.exposure.open_expected_pnl, { signed: true })
          }
        />
        <Tile
          label="All-time live P&L"
          sub={`${status.totals.settled_positions} settled · balance ${money(status.executor.balance ?? null)}`}
          value={money(status.totals.net_pnl, { signed: true })}
        />
      </Box>

      <Section description="Every one must be green for an order to be sent." title="Safety gates">
        <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" } }}>
          {status.gates.map((gate) => (
            <Stack direction="row" key={gate.id} spacing={1} sx={{ alignItems: "flex-start" }}>
              {gate.ok ? (
                <CheckCircleRoundedIcon color="success" fontSize="small" />
              ) : (
                <ErrorOutlineRoundedIcon color={gate.id === "armed" ? "disabled" : "warning"} fontSize="small" />
              )}
              <Box>
                <Typography sx={{ fontWeight: 600 }} variant="body2">
                  {gate.label}
                </Typography>
                <Typography color="text.secondary" variant="caption">
                  {gate.id === "armed" && gate.ok ? `since ${when(status.control.armed_at, zone)}` : gate.detail}
                </Typography>
              </Box>
            </Stack>
          ))}
        </Box>
        <Typography color="text.secondary" sx={{ display: "block", mt: 1.5 }} variant="caption">
          Limits: {money(status.limits.stake_per_order)} per order · {money(status.limits.max_daily_loss)} max loss per
          day · {status.limits.max_open_positions} open · {status.limits.max_open_per_game} per game. Executor:{" "}
          {status.executor.online ? `online (${status.executor.status})` : "offline"}
          {status.executor.last_error ? ` · last error: ${status.executor.last_error}` : ""}
        </Typography>
      </Section>

      <VenuesSection status={status} />

      <Section description="Real positions held now. * = cost not yet confirmed by the book's fills." flush title="Open positions">
        <OrdersTable empty="No open real-money positions." rows={status.positions} />
      </Section>

      <Section
        description="Latest 25 signals the executor handled, including the ones it skipped and why."
        flush
        title="Recent orders"
      >
        <OrdersTable empty="No real-money orders yet." rows={status.recent_orders} />
      </Section>

      {status.paper_parity ? <ParitySection parity={status.paper_parity} /> : null}

      <Section description="Every switch on, switch off and automatic stop." title="Control log">
        {status.events.length ? (
          <Stack spacing={0.75}>
            {status.events.map((event, index) => (
              <Stack direction="row" key={`${event.at}-${index}`} spacing={1.5} sx={{ alignItems: "baseline" }}>
                <Typography color="text.secondary" sx={{ minWidth: 120 }} variant="caption">
                  {when(event.at, zone)}
                </Typography>
                <Chip
                  color={event.action === "arm" ? "error" : event.action === "auto_disarm" ? "warning" : "default"}
                  label={eventLabel(event.action)}
                  size="small"
                />
                <Typography variant="body2">
                  {event.actor}
                  {event.note ? ` — ${event.note}` : ""}
                </Typography>
              </Stack>
            ))}
          </Stack>
        ) : (
          <Typography color="text.secondary" variant="body2">
            Real money has never been switched on.
          </Typography>
        )}
      </Section>
    </Stack>
  );
}
