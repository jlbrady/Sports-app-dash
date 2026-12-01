import type { LiveOrderDto, LiveStatusDto } from "@/lib/live/types";

/** A backend `GET /api/v1/live/status` payload; real money OFF and every other gate open. */
export function liveStatus(overrides: Partial<LiveStatusDto> = {}): LiveStatusDto {
  return {
    generated_at: "2026-12-05T18:00:00Z",
    execution_mode: "gated-live",
    mode: "paper",
    control: {
      armed: false,
      armed_at: null,
      armed_by: null,
      changed_at: null,
      changed_by: null,
      reason: "real-money trading has never been turned on"
    },
    trading_active: false,
    can_arm: true,
    can_arm_reason: "ready",
    gates: [
      { id: "build", label: "Build allows orders", ok: true, detail: "Signer allows GET plus one order-create route" },
      { id: "control_token", label: "Website control link", ok: true, detail: "LIVE_CONTROL_TOKEN set on the server" },
      { id: "executor", label: "Executor online", ok: true, detail: "last report 3s ago (disarmed)" },
      { id: "server_switch", label: "Server switch", ok: true, detail: "LIVE_EXECUTION_ENABLED=1 in the server .env" },
      { id: "trade_key", label: "Kalshi trade key", ok: true, detail: "loaded in the executor only" },
      { id: "armed", label: "Real money switched on", ok: false, detail: "OFF" }
    ],
    executor: { status: "disarmed", online: true, age_seconds: 3, balance: "250.00", last_error: null },
    limits: {
      stake_per_order: "10.00",
      max_daily_loss: "100.00",
      max_open_positions: 50,
      max_open_per_game: 1,
      day_boundary: "00:00 UTC"
    },
    today: {
      day_start: "2026-12-05T00:00:00Z",
      resets_at: "2026-12-06T00:00:00Z",
      realized_pnl: "0.00",
      loss_used: "0.00",
      loss_remaining: "100.00",
      loss_limit_reached: false,
      orders_sent: 0
    },
    exposure: { open_positions: 0, max_open_positions: 50, open_cost: "0.00", worst_case_loss: "0.00" },
    totals: { settled_positions: 0, net_pnl: "0.00" },
    positions: [],
    recent_orders: [],
    events: [],
    ...overrides
  };
}

export function armedStatus(overrides: Partial<LiveStatusDto> = {}): LiveStatusDto {
  const base = liveStatus();
  return liveStatus({
    mode: "live",
    trading_active: true,
    control: {
      armed: true,
      armed_at: "2026-12-05T17:00:00Z",
      armed_by: "website",
      changed_at: "2026-12-05T17:00:00Z",
      changed_by: "website",
      reason: "armed by the owner"
    },
    gates: base.gates.map((gate) => (gate.id === "armed" ? { ...gate, ok: true, detail: "since 2026-12-05T17:00:00Z" } : gate)),
    ...overrides
  });
}

export function liveOrder(overrides: Partial<LiveOrderDto> = {}): LiveOrderDto {
  return {
    live_order_id: "live_1",
    demo_trade_id: "trd_1",
    strategy_version: "2.5.0",
    ticker: "KXNBAGAME-26DEC05LALBOS-LAL",
    selection: "HOME",
    contract_side: "yes",
    contract_price: "0.4300",
    requested_count: "23",
    max_cost: "9.89",
    status: "filled",
    position_status: "open",
    filled_count: "23",
    fill_cost: "9.89",
    fees: "0.17",
    fills_reconciled: true,
    payout: null,
    net_pnl: null,
    market_result: null,
    error: null,
    expected_profit_per_contract: "0.0300",
    signal_age_seconds: "2.1",
    scheduled_start: "2026-12-06T00:30:00Z",
    submitted_at: "2026-12-05T17:30:00Z",
    settled_at: null,
    ...overrides
  };
}
