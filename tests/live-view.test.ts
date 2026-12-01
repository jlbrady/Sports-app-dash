import { describe, expect, it } from "vitest";

import {
  TOGGLE_META,
  blockingGates,
  contractLabel,
  eventLabel,
  lossUsedPercent,
  money,
  openPercent,
  orderStatusLabel,
  orderTone,
  toggleState
} from "@/lib/live/view";

import { armedStatus, liveOrder, liveStatus } from "./live-fixtures";

describe("toggle state", () => {
  it("is Paper when real money is off", () => {
    expect(toggleState(liveStatus())).toBe("paper");
  });

  it("is Live when armed and the executor can trade", () => {
    expect(toggleState(armedStatus())).toBe("live");
  });

  it("is a visible problem when armed but the executor cannot trade", () => {
    expect(toggleState(armedStatus({ trading_active: false }))).toBe("live_blocked");
  });

  it("is unknown without a status, never Paper by default", () => {
    expect(toggleState(null)).toBe("unknown");
  });

  it("has copy for every state", () => {
    for (const state of ["paper", "live", "live_blocked", "unknown"] as const) {
      expect(TOGGLE_META[state].label).toBeTruthy();
      expect(TOGGLE_META[state].hint).toBeTruthy();
    }
    expect(TOGGLE_META.paper.hint).toMatch(/paper trading runs/i);
    expect(TOGGLE_META.live.hint).toMatch(/paper trading keeps running/i);
  });
});

describe("money", () => {
  it.each([
    ["10", {}, "$10.00"],
    ["-12.5", {}, "−$12.50"],
    ["3.1", { signed: true }, "+$3.10"],
    ["0", { signed: true }, "$0.00"],
    [null, {}, "—"],
    ["", {}, "—"],
    ["abc", {}, "—"],
    [7, {}, "$7.00"]
  ] as const)("money(%j, %j) = %s", (value, options, expected) => {
    expect(money(value, options)).toBe(expected);
  });
});

describe("limit meters", () => {
  it("shows the share of the daily loss budget used, clamped", () => {
    const base = liveStatus();
    expect(lossUsedPercent(base)).toBe(0);
    expect(lossUsedPercent(liveStatus({ today: { ...base.today, loss_used: "25.00" } }))).toBe(25);
    expect(lossUsedPercent(liveStatus({ today: { ...base.today, loss_used: "150.00" } }))).toBe(100);
    expect(lossUsedPercent(liveStatus({ today: { ...base.today, loss_used: "x" } }))).toBe(0);
  });

  it("shows open positions against the cap", () => {
    const base = liveStatus();
    expect(openPercent(liveStatus({ exposure: { ...base.exposure, open_positions: 10 } }))).toBe(20);
    expect(openPercent(liveStatus({ exposure: { ...base.exposure, open_positions: 50 } }))).toBe(100);
  });
});

describe("gates", () => {
  it("lists closed gates except the arm switch itself", () => {
    expect(blockingGates(liveStatus())).toEqual([]);
    const base = liveStatus();
    const closed = liveStatus({
      gates: base.gates.map((gate) => (gate.id === "trade_key" ? { ...gate, ok: false } : gate))
    });
    expect(blockingGates(closed).map((gate) => gate.id)).toEqual(["trade_key"]);
  });
});

describe("order labels", () => {
  it.each([
    [{}, "Filled", "warn"],
    [{ status: "partial" }, "Partly filled", "warn"],
    [{ status: "no_fill", position_status: "none" }, "Not filled", "neutral"],
    [{ status: "skipped", position_status: "none" }, "Skipped", "neutral"],
    [{ status: "unknown", position_status: "none" }, "Unconfirmed", "bad"],
    [{ status: "rejected", position_status: "none" }, "Rejected", "bad"],
    [{ position_status: "settled", net_pnl: "9.83" }, "Won", "good"],
    [{ position_status: "settled", net_pnl: "-10.17" }, "Lost", "bad"],
    [{ position_status: "settled", net_pnl: "0" }, "Settled", "neutral"],
    [{ position_status: "unresolved" }, "Unresolved", "bad"]
  ] as const)("%j -> %s (%s)", (overrides, label, tone) => {
    const order = liveOrder(overrides);
    expect(orderStatusLabel(order)).toBe(label);
    expect(orderTone(order)).toBe(tone);
  });

  it("names the contract held", () => {
    expect(contractLabel({ selection: "AWAY", contract_side: "no" })).toBe("AWAY (NO)");
  });

  it("names control events", () => {
    expect(eventLabel("arm")).toBe("Real money ON");
    expect(eventLabel("disarm")).toBe("Real money OFF");
    expect(eventLabel("auto_disarm")).toBe("Automatic stop");
    expect(eventLabel("other")).toBe("other");
  });
});
