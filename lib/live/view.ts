import type { LiveBookBalanceDto, LiveOrderDto, LiveStatusDto } from "@/lib/live/types";
import { DEFAULT_ZONE, zoneLabel } from "@/lib/time-zone";

/**
 * Pure view helpers for the real-money toggle and the Live page. No fetching, no state: every
 * number shown is the backend's, formatted here.
 */

export type ToggleState = "paper" | "live" | "live_blocked" | "unknown";

/**
 * What the header switch shows. "live_blocked": real money is switched on but the executor
 * cannot act (offline, no key, server switch off), which is shown in red as a problem, never
 * as normal live trading.
 */
export function toggleState(status: LiveStatusDto | null): ToggleState {
  if (!status) return "unknown";
  if (!status.control.armed) return "paper";
  return status.trading_active ? "live" : "live_blocked";
}

export const TOGGLE_META: Record<ToggleState, { label: string; hint: string }> = {
  paper: { label: "Paper", hint: "Real money is OFF. Paper trading runs as always." },
  live: { label: "Live", hint: "Real money is ON. Paper trading keeps running alongside." },
  live_blocked: {
    label: "Live · blocked",
    hint: "Real money is switched on but the executor cannot trade right now."
  },
  unknown: { label: "Mode unknown", hint: "Could not reach the backend for the trading mode." }
};

export function money(value: string | number | null | undefined, { signed = false } = {}): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "—";
  const text = `$${Math.abs(amount).toFixed(2)}`;
  if (amount < 0) return `−${text}`;
  return signed && amount > 0 ? `+${text}` : text;
}

/** Share of the daily loss budget used, 0–100, for the meter. */
export function lossUsedPercent(status: LiveStatusDto): number {
  const used = Number(status.today.loss_used);
  const limit = Number(status.limits.max_daily_loss);
  if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) return 0;
  return Math.min(100, Math.max(0, (used / limit) * 100));
}

export function openPercent(status: LiveStatusDto): number {
  const max = status.exposure.max_open_positions;
  return max > 0 ? Math.min(100, (status.exposure.open_positions / max) * 100) : 0;
}

/** Gates that are closed, excluding the arm switch itself (that one is the toggle). */
export function blockingGates(status: LiveStatusDto) {
  return status.gates.filter((gate) => !gate.ok && gate.id !== "armed");
}

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_submit: "Sending",
  acknowledged: "Confirming",
  filled: "Filled",
  partial: "Partly filled",
  no_fill: "Not filled",
  rejected: "Rejected",
  error: "Error",
  unknown: "Unconfirmed",
  skipped: "Skipped"
};

export function orderStatusLabel(order: LiveOrderDto): string {
  if (order.position_status === "settled") {
    const pnl = Number(order.net_pnl);
    return Number.isFinite(pnl) ? (pnl > 0 ? "Won" : pnl < 0 ? "Lost" : "Settled") : "Settled";
  }
  if (order.position_status === "unresolved") return "Unresolved";
  if (order.status === "rejected" && refusedForLocation(order.error)) return "Refused · location";
  if (order.status === "rejected" && order.error?.includes("INSUFFICIENT_BALANCE")) return "Refused · balance";
  return ORDER_STATUS_LABEL[order.status] ?? order.status;
}

/** A venue refusal caused by the owner's location (Novig answers HTTP 451). */
export function refusedForLocation(error: string | null | undefined): boolean {
  return Boolean(error && (/\b451\b/.test(error) || /GEOLOCATION/i.test(error)));
}

export interface VenueAlert {
  venue: string;
  severity: "error" | "warning" | "info";
  title: string;
  body: string;
}

const LOCATION_RECENT_MS = 24 * 60 * 60 * 1000;

/** Banners for the top of the Live page: a book paused by the location check or its balance. */
export function venueAlerts(status: LiveStatusDto, now: number = Date.now(), zone: string = DEFAULT_ZONE): VenueAlert[] {
  const alerts: VenueAlert[] = [];
  for (const [venue, report] of Object.entries(status.multi_venue?.venues ?? {})) {
    const name = venueLabel(venue);
    const until = pausedUntil(report.problem);
    const retry = until ? ` It tries again automatically at ${clock(until, zone)}.` : "";
    if (report.pause_kind === "location") {
      alerts.push({
        venue,
        severity: "error",
        title: `${name} is paused: its location check failed`,
        body:
          `${name} refused the order because it has not confirmed your location (HTTP 451). ` +
          `${name} only takes orders after your phone has shared its location in the last 3 days. ` +
          `Open the ${name} app on your phone with location on and no VPN (orders are refused in AZ, MI and NV).` +
          retry +
          " The other books keep trading meanwhile."
      });
    } else if (report.pause_kind === "balance") {
      alerts.push({
        venue,
        severity: "warning",
        title: `${name} is paused: not enough balance`,
        body: `${name} refused the order for insufficient balance. Add funds to the sillysportsdash-live subaccount in ${name}.${retry} The other books keep trading meanwhile.`
      });
    } else if (report.location_failed_at) {
      const at = Date.parse(report.location_failed_at);
      if (Number.isFinite(at) && now - at < LOCATION_RECENT_MS) {
        alerts.push({
          venue,
          severity: "info",
          title: `${name}'s location check failed at ${clock(at, zone)}`,
          body: `${name} is trading again. If it keeps happening, open the ${name} app on your phone at least every 3 days.`
        });
      }
    }
  }
  return alerts;
}

function pausedUntil(problem: string | null | undefined): number | null {
  const match = problem?.match(/^paused until (\S+): /);
  const at = match ? Date.parse(match[1]) : NaN;
  return Number.isFinite(at) ? at : null;
}

function clock(ms: number, zone: string): string {
  const at = new Date(ms);
  return `${at.toLocaleString("en-US", { hour: "numeric", minute: "2-digit", month: "short", day: "numeric", timeZone: zone })} ${zoneLabel(zone, at)}`;
}

export type Tone = "good" | "bad" | "warn" | "neutral";

export function orderTone(order: LiveOrderDto): Tone {
  if (order.position_status === "settled") {
    const pnl = Number(order.net_pnl);
    return pnl > 0 ? "good" : pnl < 0 ? "bad" : "neutral";
  }
  if (["unknown", "error", "rejected"].includes(order.status) || order.position_status === "unresolved") {
    return "bad";
  }
  if (order.status === "skipped" || order.status === "no_fill") return "neutral";
  return "warn";
}

const ACTION_LABEL: Record<string, string> = {
  arm: "Real money ON",
  disarm: "Real money OFF",
  auto_disarm: "Automatic stop",
  book_on: "Book switched on",
  book_off: "Book switched off"
};

export function eventLabel(action: string): string {
  return ACTION_LABEL[action] ?? action;
}

export function contractLabel(order: Pick<LiveOrderDto, "contract_side" | "selection">): string {
  if (order.contract_side !== "yes" && order.contract_side !== "no") return order.selection;
  return `${order.selection} (${order.contract_side.toUpperCase()})`;
}

export const VENUES = ["kalshi", "novig", "prophetx"] as const;

const VENUE_LABEL: Record<string, string> = { kalshi: "Kalshi", novig: "Novig", prophetx: "ProphetX" };

/** The book an order went to; rows from before multi-venue trading are Kalshi. */
export function venueLabel(venue: string | null | undefined): string {
  const key = venue || "kalshi";
  return VENUE_LABEL[key] ?? key;
}

/** Filled amount: Kalshi/Novig whole $1 contracts; ProphetX's USD stake gives fractions. */
export function filledLabel(order: Pick<LiveOrderDto, "filled_count" | "requested_count">): string {
  const fmt = (value: string) => {
    const n = Number(value);
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  };
  return `${fmt(order.filled_count)}/${fmt(order.requested_count)}`;
}

export type VenueState = "trading" | "paused" | "not_ready" | "off";

/** One book's line on the Live page: its switch, and whether real money can reach it. */
export function venueState(status: LiveStatusDto, venue: string): { state: VenueState; label: string; detail: string } {
  const report = status.multi_venue?.venues?.[venue];
  if (!report) {
    return venue === "kalshi"
      ? { state: "trading", label: "Real money", detail: "Kalshi-only build" }
      : { state: "off", label: "Off", detail: "this backend has no multi-venue engine" };
  }
  if (report.switched_on === undefined) {
    // Backend without book switches: its own report only.
    if (report.trading) return { state: "trading", label: "Real money", detail: "orders go here when it has the best price" };
    if (report.problem?.startsWith("paused")) return { state: "paused", label: "Paused", detail: report.problem };
    if (!report.in_live_venues) {
      return {
        state: "off",
        label: "Off",
        detail: report.problem ?? `not in LIVE_VENUES on the server${report.client_ready ? " (key ready)" : ""}`
      };
    }
    return { state: "not_ready", label: "Not set up", detail: report.problem ?? "no client" };
  }
  if (!report.switched_on) {
    return {
      state: "off",
      label: "Off",
      detail: canSwitchOn(status, venue)
        ? "switched off: gets no real money"
        : (report.problem ?? "not available on the server")
    };
  }
  if (report.trading) return { state: "trading", label: "Real money", detail: "competes for each signal on price" };
  if (report.problem?.startsWith("paused")) return { state: "paused", label: "Paused", detail: report.problem };
  return { state: "not_ready", label: "On · not ready", detail: report.problem ?? "no working key on the server" };
}

/** Whether the switch may be turned ON (turning OFF is always allowed). */
export function canSwitchOn(status: LiveStatusDto, venue: string): boolean {
  const report = status.multi_venue?.venues?.[venue];
  if (!report || report.switched_on === undefined) return false; // older backend: no switches
  return report.can_switch_on ?? false;
}

/** Whether this backend supports book switches at all. */
export function hasBookSwitches(status: LiveStatusDto): boolean {
  return Object.values(status.multi_venue?.venues ?? {}).some((v) => v.switched_on !== undefined);
}

export function booksOn(status: LiveStatusDto): string[] {
  return Object.entries(status.multi_venue?.venues ?? {})
    .filter(([, v]) => v.switched_on)
    .map(([k]) => k);
}

export function strategyLabel(status: LiveStatusDto): string {
  return status.multi_venue?.active
    ? "Best price across books (ssd-paper-ev-best)"
    : "Kalshi only (ssd-paper-ev)";
}

/** The bet in words when the backend names it, else the venue's own market id. */
export function betLabel(order: Pick<LiveOrderDto, "bet_label" | "ticker">): string {
  return order.bet_label || order.ticker;
}

const PARITY_LABEL: Record<string, string> = {
  ordered: "Real order",
  skipped: "Skipped",
  not_considered: "Not mirrored",
  pending: "Waiting"
};

export function parityLabel(outcome: string): string {
  return PARITY_LABEL[outcome] ?? outcome;
}

/** Paper price as a probability; ProphetX prices are fractions of a dollar like the others. */
export function priceCents(value: string | null | undefined): string {
  const n = Number(value);
  return Number.isFinite(n) && value !== null && value !== "" ? `${(n * 100).toFixed(1)}¢` : "—";
}

export interface BalanceView {
  /** The headline figure, e.g. "$41.20". */
  value: string;
  /** What the headline is: "Balance" or "Main wallet". */
  label: string;
  /** Extra lines: Kalshi shards, Novig's trading subaccount. */
  lines: string[];
  /** When it was read, e.g. "read 30s ago". */
  age: string | null;
  /** A failed or old read, shown as a warning. */
  problem: string | null;
}

function agoLabel(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m ago`;
}

/** Novig's trading subaccount: its balance, or why it isn't shown (each read fails alone). */
function subaccountLine(b: LiveBookBalanceDto): string {
  const failed = b.subaccount_error ? `last read failed: ${b.subaccount_error}` : null;
  if (b.subaccount != null) return `Trading subaccount: ${money(b.subaccount)}${failed ? ` (${failed})` : ""}`;
  if (b.subaccount_error) return `Trading subaccount: not read (${b.subaccount_error})`;
  return b.subaccount_note ? "Trading subaccount: not read (safety rule)" : "Trading subaccount: —";
}

/** A book's balance for its card on /live, or null when the backend doesn't report balances. */
export function balanceView(status: LiveStatusDto, venue: string): BalanceView | null {
  const b = status.balances?.[venue];
  if (!b) return null;
  const novig = venue === "novig";
  const lines: string[] = [];
  const shards = Object.entries(b.shards ?? {});
  if (shards.length > 1 || (shards.length === 1 && b.total != null && shards[0][1] !== b.total)) {
    for (const [index, amount] of shards) lines.push(`Shard ${index}: ${money(amount)}`);
  }
  if (novig) lines.push(subaccountLine(b));
  const age = b.age_seconds == null || !b.read_at ? null : `read ${agoLabel(b.age_seconds)}`;
  const problem = b.error
    ? `Last read failed: ${b.error}`
    : b.stale && b.read_at
      ? "Balance is more than 5 minutes old"
      : null;
  return { value: money(novig ? b.wallet : b.total), label: novig ? "Main wallet" : "Balance", lines, age, problem };
}
