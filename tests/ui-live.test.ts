import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LiveDashboard, LiveView } from "@/components/live/live-dashboard";
import { TradingModeToggle } from "@/components/live/trading-mode-toggle";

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
    expect(html).toContain("Reached: no new orders until 00:00 UTC");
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

  it("the website never calls a venue directly", () => {
    for (const file of [...files(path.join(ROOT, "app")), ...files(path.join(ROOT, "lib")), ...files(path.join(ROOT, "components"))]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/kalshi\.com|portfolio\/(events\/)?orders/i);
    }
  });
});
