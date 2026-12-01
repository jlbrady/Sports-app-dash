/**
 * DTOs for the backend's real-money endpoints (`GET /api/v1/live/status`,
 * `POST /api/v1/live/control`; backend docs/LIVE_TRADING.md). Values are computed by the
 * backend; money is a decimal string in dollars.
 */

export type TradingMode = "paper" | "live";

export interface LiveGateDto {
  id: "build" | "control_token" | "executor" | "server_switch" | "trade_key" | "armed" | string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface LiveControlDto {
  armed: boolean;
  armed_at: string | null;
  armed_by: string | null;
  changed_at: string | null;
  changed_by: string | null;
  reason: string | null;
}

export interface LiveOrderDto {
  live_order_id: string;
  demo_trade_id: string;
  strategy_version: string;
  ticker: string;
  selection: string;
  contract_side: "yes" | "no";
  contract_price: string;
  requested_count: string;
  max_cost: string | null;
  status: "pending_submit" | "filled" | "partial" | "no_fill" | "rejected" | "error" | "unknown" | "skipped" | string;
  position_status: "none" | "open" | "settled" | "unresolved" | string;
  filled_count: string;
  fill_cost: string | null;
  fees: string | null;
  fills_reconciled: boolean;
  payout: string | null;
  net_pnl: string | null;
  market_result: string | null;
  error: string | null;
  expected_profit_per_contract: string | null;
  signal_age_seconds: string;
  scheduled_start: string | null;
  submitted_at: string | null;
  settled_at: string | null;
}

export interface LiveEventDto {
  at: string | null;
  action: "arm" | "disarm" | "auto_disarm" | string;
  actor: string;
  note: string | null;
}

export interface LiveStatusDto {
  generated_at: string;
  execution_mode: string;
  mode: TradingMode;
  control: LiveControlDto;
  trading_active: boolean;
  can_arm: boolean;
  can_arm_reason: string;
  gates: LiveGateDto[];
  executor: {
    status?: string;
    online: boolean;
    age_seconds: number | null;
    balance?: string | null;
    open_positions?: number;
    venue_open_positions?: number | null;
    last_error?: string | null;
    consecutive_errors?: number;
  };
  limits: {
    stake_per_order: string;
    max_daily_loss: string;
    max_open_positions: number;
    max_open_per_game: number;
    day_boundary: string;
    [key: string]: string | number;
  };
  today: {
    day_start: string;
    resets_at: string;
    realized_pnl: string;
    loss_used: string;
    loss_remaining: string;
    loss_limit_reached: boolean;
    orders_sent: number;
  };
  exposure: {
    open_positions: number;
    max_open_positions: number;
    open_cost: string;
    worst_case_loss: string;
  };
  totals: { settled_positions: number; net_pnl: string };
  positions: LiveOrderDto[];
  recent_orders: LiveOrderDto[];
  events: LiveEventDto[];
}

/** What the website's own routes return to the browser. */
export type LiveStatusResponse =
  | { ok: true; status: LiveStatusDto }
  | { ok: false; error: string; status?: LiveStatusDto };
