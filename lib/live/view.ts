import type { LiveOrderDto, LiveStatusDto } from "@/lib/live/types";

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
  return ORDER_STATUS_LABEL[order.status] ?? order.status;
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
  auto_disarm: "Automatic stop"
};

export function eventLabel(action: string): string {
  return ACTION_LABEL[action] ?? action;
}

export function contractLabel(order: Pick<LiveOrderDto, "contract_side" | "selection">): string {
  return `${order.selection} (${order.contract_side.toUpperCase()})`;
}
