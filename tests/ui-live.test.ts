import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LiveDashboard, LiveView } from "@/components/live/live-dashboard";
import { TradingModeToggle } from "@/components/live/trading-mode-toggle";

import { balanceView } from "@/lib/live/view";

import { armedStatus, liveOrder, liveStatus } from "./live-fixtures";

const ROOT = path.resolve(__dirname, "..");

describe("Live page", () => {
  it("shows Paper mode, the limits and a closed arm switch by default", () => {
    const html = renderToStaticMarkup(createElement(LiveView, { status: liveStatus(), error: null }));
    expect(html).toContain("Real money is OFF");
    expect(html).toContain("$10.00 per order");
    expect(html).toContain("$100.00 max loss per");
    expect(html).toContain("0 / 50");
    expect(html).toContain("Real money has never been switched on");
    expect(html).toContain("No open real-money positions");
  });

  it("shows Live mode with positions, P&L and the control log", () => {
    const status = armedStatus({
      today: { ...liveStatus().today, realized_pnl: "-20.34", loss_used: "20.34", loss_remaining: "79.66", orders_sent: 3 },
      exposure: { open_positions: 1, max_open_positions: 50, open_cost: "10.06", worst_case_loss: "10.06" },
      positions: [liveOrder()],
      recent_orders: [
        liveOrder(),
        liveOrder({ live_order_id: "live_2", status: "skipped", position_status: "none", error: "already holding a position on game X" }),
        liveOrder({ live_order_id: "live_3", position_status: "settled", net_pnl: "-10.17" })
      ],
      events: [{ at: "2026-12-05T17:00:00Z", action: "arm", actor: "website", note: "trial" }]
    });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toContain("Real money is ON");
    expect(html).toContain("−$20.34");
    expect(html).toContain("$79.66 of $100.00 left");
    expect(html).toContain("1 / 50");
    expect(html).toContain("KXNBAGAME-26DEC05LALBOS-LAL");
    expect(html).toContain("already holding a position");
    expect(html).toContain("Lost");
    expect(html).toContain("Real money ON");
    expect(html).toContain("trial");
  });

  it("calls out a switched-on but blocked executor", () => {
    const status = armedStatus({ trading_active: false, can_arm_reason: "the live executor last reported 300s ago" });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toContain("no orders can be sent");
    expect(html).toContain("300s ago");
  });

  it("says when the daily loss limit is reached", () => {
    const status = armedStatus({
      today: { ...liveStatus().today, loss_used: "100.00", loss_remaining: "0.00", loss_limit_reached: true }
    });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toMatch(/Reached: no new orders until [A-Z][a-z]{2} \d+, \d+:\d{2} [AP]M E[ST]/);
  });

  it("starts as a loading skeleton, never as an assumed mode", () => {
    const html = renderToStaticMarkup(createElement(LiveDashboard));
    expect(html).not.toContain("Real money is");
    expect(html).toContain("MuiSkeleton");
  });
});

describe("header switch", () => {
  it("renders both modes and is disabled until the real mode is known", () => {
    const html = renderToStaticMarkup(createElement(TradingModeToggle));
    expect(html).toContain('aria-label="Trading mode"');
    expect(html).toContain(">Paper<");
    expect(html).toContain("Live");
    expect(html).toMatch(/disabled/);
  });
});

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (name === "node_modules" || name.startsWith(".")) return [];
    return statSync(full).isDirectory() ? files(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe("secrets stay on the server", () => {
  const clientFiles = [...files(path.join(ROOT, "components")), ...files(path.join(ROOT, "app"))].filter((file) =>
    /^["']use client["']/.test(readFileSync(file, "utf8").trimStart())
  );

  it("found the client components", () => {
    expect(clientFiles.some((file) => file.endsWith("trading-mode-toggle.tsx"))).toBe(true);
  });

  it("no client component reads a secret or imports the server-only live modules", () => {
    for (const file of clientFiles) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/LIVE_CONTROL_TOKEN|SITE_PASSWORD|RESEARCH_API_TOKEN|process\.env/);
      expect(source, file).not.toMatch(/@\/lib\/live\/(backend|auth)/);
      expect(source, file).not.toMatch(/NEXT_PUBLIC_/);
    }
  });

  it("the login page never prints the guest credentials (the owner shares them directly)", () => {
    for (const file of ["components/auth/login-form.tsx", "app/login/page.tsx"]) {
      expect(readFileSync(path.join(ROOT, file), "utf8"), file).not.toMatch(/guest/i);
    }
  });

  it("the website never calls a venue directly", () => {
    for (const file of [...files(path.join(ROOT, "app")), ...files(path.join(ROOT, "lib")), ...files(path.join(ROOT, "components"))]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/kalshi\.com|portfolio\/(events\/)?orders/i);
    }
  });
});

describe("Live page: bets, expected P&L and paper vs real money", () => {
  it("names a ProphetX bet instead of its id and shows expected P&L", () => {
    const position = liveOrder({
      venue: "prophetx",
      ticker: "1704800355:219:ML",
      bet_label: "Cleveland Cavaliers moneyline",
      event_name: "Cleveland Cavaliers at Chicago Bulls",
      league: "NBA",
      expected_pnl: "0.0082",
      position_status: "open"
    });
    const status = armedStatus({
      positions: [position],
      exposure: { ...armedStatus().exposure, open_expected_pnl: "0.09" }
    });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toContain("Cleveland Cavaliers moneyline");
    expect(html).toContain("Cleveland Cavaliers at Chicago Bulls · NBA");
    expect(html).toContain("1704800355:219:ML"); // still there, as the book's id
    expect(html).toContain("Open expected P&amp;L");
    expect(html).toContain("+$0.09");
    expect(html).toContain("+0.8¢");
  });

  it("falls back to the venue id on an older backend", () => {
    const status = armedStatus({ positions: [liveOrder({ ticker: "KXNBAGAME-X", position_status: "open" })] });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toContain("KXNBAGAME-X");
  });

  it("lists every paper signal with what real money did and why", () => {
    const status = armedStatus({
      paper_parity: {
        strategy_id: "ssd-paper-ev-best",
        hours: 24,
        counts: { signals: 2, ordered: 1, skipped: 1, not_considered: 0 },
        note: "Paper trades $10.",
        items: [
          {
            demo_trade_id: "t1",
            opened_at: "2026-12-03T14:07:03Z",
            event_name: "South Dakota at North Florida",
            bet_label: "North Florida -1.5",
            paper_venue: "kalshi",
            paper_price: "0.48",
            paper_stake: "9.60",
            live_venue: null,
            live_status: "skipped",
            outcome: "skipped",
            reason: "price moved on every qualifying venue; not chased"
          },
          {
            demo_trade_id: "t2",
            opened_at: "2026-12-03T14:30:07Z",
            event_name: "Wright St at Milwaukee",
            bet_label: "Milwaukee moneyline",
            paper_venue: "novig",
            paper_price: "0.37",
            paper_stake: "9.99",
            live_venue: "novig",
            live_status: "filled",
            outcome: "ordered",
            reason: null
          }
        ]
      }
    });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toContain("Paper vs real money");
    expect(html).toContain("2 paper signals · 1 sent as real orders · 1 skipped");
    expect(html).toContain("price moved on every qualifying venue");
    expect(html).toContain("Real order · Novig");
    expect(html).toContain("Kalshi · 48.0¢");
  });
});

describe("Live page: each book's balance", () => {
  const balances = {
    kalshi: { total: "41.20", shards: { "0": "40.00", "1": "1.20" }, read_at: "2026-12-03T18:00:00Z", error: null, age_seconds: 30, stale: false },
    prophetx: { total: "12.34", read_at: "2026-12-03T17:50:00Z", error: null, age_seconds: 600, stale: true },
    novig: {
      wallet: "7.12",
      subaccount: "3.99",
      subaccount_read_at: "2026-12-03T17:59:00Z",
      subaccount_error: null,
      read_at: "2026-12-03T17:59:00Z",
      error: "NovigReadError: Novig read HTTP 429",
      age_seconds: 90,
      stale: false
    }
  };

  it("formats Kalshi shards, a stale ProphetX read and Novig's wallet with its failed refresh", () => {
    const status = armedStatus({ balances });
    expect(balanceView(status, "kalshi")).toEqual({
      value: "$41.20",
      label: "Balance",
      lines: ["Shard 0: $40.00", "Shard 1: $1.20"],
      age: "read 30s ago",
      problem: null
    });
    expect(balanceView(status, "prophetx")?.problem).toBe("Balance is more than 5 minutes old");
    expect(balanceView(status, "prophetx")?.age).toBe("read 10m ago");
    const novig = balanceView(status, "novig");
    expect(novig?.label).toBe("Main wallet");
    expect(novig?.value).toBe("$7.12");
    expect(novig?.lines).toEqual(["Trading subaccount: $3.99"]);
    expect(novig?.problem).toContain("HTTP 429");
  });

  it("shows the Novig subaccount's own failed read, and an older backend's safety note", () => {
    const novig = (sub: Record<string, unknown>) =>
      balanceView(armedStatus({ balances: { novig: { wallet: "7.12", read_at: "x", age_seconds: 5, ...sub } } }), "novig")?.lines;
    expect(novig({ subaccount: "3.99", subaccount_error: "NovigReadError: Novig read HTTP 404" })).toEqual([
      "Trading subaccount: $3.99 (last read failed: NovigReadError: Novig read HTTP 404)"
    ]);
    expect(novig({ subaccount: null, subaccount_error: "NOVIG_TRADE_KEY_ID is not set on the server" })).toEqual([
      "Trading subaccount: not read (NOVIG_TRADE_KEY_ID is not set on the server)"
    ]);
    expect(novig({ subaccount: null, subaccount_note: "not read" })).toEqual(["Trading subaccount: not read (safety rule)"]);
  });

  it("shows no shard lines for a single shard holding everything, and nothing on older backends", () => {
    const one = armedStatus({ balances: { kalshi: { total: "5.00", shards: { "0": "5.00" }, read_at: "x", age_seconds: 5 } } });
    expect(balanceView(one, "kalshi")?.lines).toEqual([]);
    expect(balanceView(armedStatus(), "kalshi")).toBeNull();
  });

  it("renders the balances on each book's card", () => {
    const html = renderToStaticMarkup(createElement(LiveView, { status: armedStatus({ balances }), error: null }));
    expect(html).toContain("$41.20");
    expect(html).toContain("Shard 1: $1.20");
    expect(html).toContain("Main wallet");
    expect(html).toContain("Trading subaccount: $3.99");
  });
});
