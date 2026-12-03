import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LiveView } from "@/components/live/live-dashboard";
import type { LiveMultiVenueDto } from "@/lib/live/types";
import { contractLabel, filledLabel, strategyLabel, venueLabel, venueState } from "@/lib/live/view";

import { armedStatus, liveOrder, liveStatus } from "./live-fixtures";

function multi(overrides: Partial<LiveMultiVenueDto> = {}): LiveMultiVenueDto {
  return {
    active: true,
    mirror_strategy: "ssd-paper-ev-best",
    version: "live-best-0.2.0",
    venues: {
      kalshi: { in_live_venues: true, client_ready: true, trading: true, problem: null },
      novig: {
        in_live_venues: true,
        client_ready: true,
        trading: false,
        problem: "paused until 2026-12-05T18:30:00+00:00: Novig's location check failed (451): open the Novig app"
      },
      prophetx: { in_live_venues: false, client_ready: true, trading: false, problem: null }
    },
    counters: { orders_filled: 4, unknown_found: 1, regraded: 1 },
    last_error: null,
    ...overrides
  };
}

describe("multi-venue view helpers", () => {
  it("labels books, with old rows as Kalshi", () => {
    expect(venueLabel(undefined)).toBe("Kalshi");
    expect(venueLabel("novig")).toBe("Novig");
    expect(venueLabel("prophetx")).toBe("ProphetX");
  });

  it("shows Novig/ProphetX selections without a YES/NO side", () => {
    expect(contractLabel({ selection: "HOME", contract_side: "outcome" })).toBe("HOME");
    expect(contractLabel({ selection: "HOME", contract_side: "no" })).toBe("HOME (NO)");
  });

  it("formats ProphetX's fractional contracts", () => {
    expect(filledLabel({ filled_count: "2.05", requested_count: "2.05" })).toBe("2.05/2.05");
    expect(filledLabel({ filled_count: "2", requested_count: "2" })).toBe("2/2");
  });

  it("reads each book's state from the executor's report", () => {
    const status = liveStatus({ multi_venue: multi() });
    expect(venueState(status, "kalshi").state).toBe("trading");
    expect(venueState(status, "novig")).toMatchObject({ state: "paused" });
    expect(venueState(status, "prophetx")).toMatchObject({ state: "off" });
    expect(venueState(status, "prophetx").detail).toContain("key ready");
    expect(strategyLabel(status)).toContain("Best price");
  });

  it("treats an older backend as Kalshi only", () => {
    const status = liveStatus();
    expect(venueState(status, "kalshi").state).toBe("trading");
    expect(venueState(status, "novig").state).toBe("off");
    expect(strategyLabel(status)).toContain("Kalshi only");
  });
});

describe("Live page books", () => {
  it("shows each book, its state, totals and the Book column", () => {
    const status = armedStatus({
      multi_venue: multi(),
      totals: {
        settled_positions: 2,
        net_pnl: "0.52",
        by_venue: {
          kalshi: { orders: 3, open: 1, settled: 1, net_pnl: "0.30", regraded: 0 },
          novig: { orders: 2, open: 0, settled: 1, net_pnl: "0.22", regraded: 1 },
          prophetx: { orders: 0, open: 0, settled: 0, net_pnl: "0.00", regraded: 0 }
        }
      },
      recent_orders: [
        liveOrder({
          venue: "novig",
          contract_side: "outcome",
          corrections: [
            {
              at: "2026-12-06T10:00:00Z",
              from: { result: "loss", payout: "0", net_pnl: "-0.98" },
              to: { result: "win", payout: "2", net_pnl: "1.02" }
            }
          ]
        })
      ]
    });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toContain("Books");
    expect(html).toContain("Best price across books");
    expect(html).toContain("Paused");
    expect(html).toContain("open the Novig app");
    expect(html).toContain("1 re-graded");
    expect(html).toContain("Re-graded ×1");
    expect(html).toContain(">Book<");
    expect(html).toContain("Novig");
    expect(html).toContain("1 unclear orders found");
  });
});
