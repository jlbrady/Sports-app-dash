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

export type LiveVenue = "kalshi" | "novig" | "prophetx";

/** A correction the venue made after settling (a re-grade); old and new are kept. */
export interface LiveCorrectionDto {
  at: string;
  from: { result: string | null; payout: string | null; net_pnl: string | null };
  to: { result: string | null; payout: string | null; net_pnl: string | null };
}

export interface LiveOrderDto {
  live_order_id: string;
  /** The game and the bet in words (absent from older backends). */
  event_name?: string | null;
  league?: string | null;
  market_type?: string | null;
  line?: string | null;
  /** "Elon +2.5", "Under 224.5", "UC Irvine moneyline". */
  bet_label?: string | null;
  /** Contracts held × expected profit per contract at entry (fair − price − fee). */
  expected_pnl?: string | null;
  /** Absent from backends before multi-venue trading: Kalshi. */
  venue?: LiveVenue | string;
  venue_order_id?: string | null;
  corrections?: LiveCorrectionDto[];
  demo_trade_id: string;
  strategy_version: string;
  ticker: string;
  selection: string;
  /** "outcome": a Novig/ProphetX order buys the selection itself (no YES/NO). */
  contract_side: "yes" | "no" | "outcome" | string;
  contract_price: string;
  requested_count: string;
  max_cost: string | null;
  status:
    | "pending_submit"
    | "acknowledged"
    | "filled"
    | "partial"
    | "no_fill"
    | "rejected"
    | "error"
    | "unknown"
    | "skipped"
    | string;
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

export interface LiveVenueStatusDto {
  /** Why the book is paused right now: the owner's location check (Novig 451) or its balance. */
  pause_kind?: "location" | "balance" | null;
  /** When the venue last refused because of the owner's location (ISO), if ever since start. */
  location_failed_at?: string | null;
  /** The owner's switch for this book on the Live page (absent from older backends). */
  switched_on?: boolean;
  /** Allowed on the server and has a working key: switching it on would take effect. */
  can_switch_on?: boolean;
  /** Named in the server's LIVE_VENUES. */
  in_live_venues: boolean;
  /** The executor holds a working client (key) for it. */
  client_ready: boolean;
  /** Real money goes here (when real money is on): switched on, allowed, ready, not paused. */
  trading: boolean;
  problem: string | null;
}

export interface LiveVenueTotalsDto {
  orders: number;
  open: number;
  settled: number;
  net_pnl: string | null;
  regraded: number;
}

export interface LiveMultiVenueDto {
  /** The multi-venue engine runs (LIVE_MIRROR_STRATEGY=ssd-paper-ev-best). */
  active: boolean;
  mirror_strategy: string;
  version: string | null;
  venues: Record<string, LiveVenueStatusDto>;
  counters: Record<string, number>;
  last_error: string | null;
}

/** One book's balance as last read by the executor (once a minute; read-only). */
export interface LiveBookBalanceDto {
  /** Kalshi and ProphetX: the account balance. */
  total?: string | null;
  /** Kalshi: each exchange shard's balance (an order spends only its market's shard). */
  shards?: Record<string, string | null>;
  /** Novig: the main (cash) wallet. */
  wallet?: string | null;
  /** Novig: the trading subaccount (read since backend PR #74; older backends send a note). */
  subaccount?: string | null;
  subaccount_read_at?: string | null;
  subaccount_error?: string | null;
  /** Older backends only: why the subaccount was not read. */
  subaccount_note?: string;
  read_at?: string | null;
  error?: string | null;
  age_seconds?: number | null;
  stale?: boolean;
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
    /** Sum of the open positions' expected P&L (absent from older backends). */
    open_expected_pnl?: string | null;
  };
  totals: { settled_positions: number; net_pnl: string; by_venue?: Record<string, LiveVenueTotalsDto> };
  /** Absent from backends before multi-venue trading. */
  multi_venue?: LiveMultiVenueDto;
  /** Each book's balance (absent from older backends). */
  balances?: Record<string, LiveBookBalanceDto>;
  positions: LiveOrderDto[];
  recent_orders: LiveOrderDto[];
  events: LiveEventDto[];
  /** Every paper signal of the mirrored strategy (last 24 h) and what real money did with it. */
  paper_parity?: LivePaperParityDto;
}

export interface LivePaperParityItemDto {
  demo_trade_id: string;
  opened_at: string | null;
  event_name: string | null;
  bet_label: string | null;
  paper_venue: string;
  paper_price: string;
  paper_stake: string | null;
  live_venue: string | null;
  live_status: string | null;
  outcome: "ordered" | "skipped" | "not_considered" | "pending" | string;
  reason: string | null;
}

export interface LivePaperParityDto {
  strategy_id: string;
  hours: number;
  counts: Record<string, number>;
  items: LivePaperParityItemDto[];
  note: string;
}

/** What the website's own routes return to the browser. */
export type LiveStatusResponse =
  | { ok: true; status: LiveStatusDto }
  | { ok: false; error: string; status?: LiveStatusDto };
