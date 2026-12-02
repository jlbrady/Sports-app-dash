import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { toAlternativeView, toOpportunityView, toTradeView } from "@/lib/research/adapter";
import { BEST_STRATEGY_ID, bookLabel, parseBook, venueParam, withBook } from "@/lib/research/books";
import { fixtureOpportunities } from "@/lib/research/fixtures";
import { getActiveOpportunities, getDemoTrades, getPerformanceSummary, resetResearchCache } from "@/lib/research/service";
import type { DemoTradeDto } from "@/lib/research/types";

describe("books", () => {
  it("parses the book from the URL, defaulting to Kalshi", () => {
    expect(parseBook("novig")).toBe("novig");
    expect(parseBook(["ProphetX"])).toBe("prophetx");
    expect(parseBook("all")).toBe("all");
    expect(parseBook("bogus")).toBe("kalshi");
    expect(parseBook(undefined)).toBe("kalshi");
  });

  it("sends no venue parameter for Kalshi, so default requests are unchanged", () => {
    expect(venueParam("kalshi")).toBeUndefined();
    expect(venueParam("novig")).toBe("novig");
    expect(venueParam("all")).toBe("all");
    expect(withBook("/research/trades", "kalshi")).toBe("/research/trades");
    expect(withBook("/research/trades", "prophetx")).toBe("/research/trades?book=prophetx");
  });

  it("labels venues", () => {
    expect(bookLabel("novig")).toBe("Novig");
    expect(bookLabel("prophetx")).toBe("ProphetX");
    expect(bookLabel("kalshi")).toBe("Kalshi");
    expect(bookLabel(null)).toBe("Kalshi");
  });
});

describe("book in view models", () => {
  it("shows each opportunity's book from its market", () => {
    const dto = fixtureOpportunities[0];
    expect(toOpportunityView({ ...dto, market: { ...dto.market, venue: "novig" } }).bookLabel).toBe("Novig");
    expect(toOpportunityView(dto).bookLabel).toBe("Kalshi");
  });

  it("formats the other books' candidates at entry", () => {
    expect(
      toAlternativeView({
        venue: "kalshi",
        qualified: true,
        reason: "novig offered a more lucrative position on this event",
        ask: "0.5000",
        ev_per_contract: "0.0400",
        expected_profit: "0.08"
      })
    ).toEqual({
      bookLabel: "Kalshi",
      lineLabel: null,
      qualified: true,
      askLabel: "50.0¢",
      evPerContractLabel: "+4.00¢",
      expectedProfitLabel: "+$0.08",
      reason: "novig offered a more lucrative position on this event"
    });
    expect(toAlternativeView({ venue: "prophetx", qualified: false, reason: "stale" }).askLabel).toBe("—");
  });
});

describe("requests per book", () => {
  const urls: string[] = [];
  const originalFetch = globalThis.fetch;
  const originalBase = process.env.RESEARCH_API_BASE_URL;

  beforeEach(() => {
    urls.length = 0;
    resetResearchCache();
    process.env.RESEARCH_API_BASE_URL = "http://research.test";
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url.replace("http://research.test", ""));
      if (url.includes("/performance/summary")) {
        return Response.json({ total_trades: 0 });
      }
      const best = url.includes(`strategy_id=${BEST_STRATEGY_ID}`);
      const item = { demo_trade_id: best ? "best-1" : "std-1" } as DemoTradeDto;
      return Response.json({ items: [item], total: 1, limit: 200, offset: 0 });
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env.RESEARCH_API_BASE_URL = originalBase;
  });

  it("keeps Kalshi's requests exactly as before and adds venue for the others", async () => {
    await getActiveOpportunities();
    await getActiveOpportunities("novig");
    await getPerformanceSummary("prophetx");
    expect(urls[0]).not.toContain("venue=");
    expect(urls[1]).toContain("venue=novig");
    expect(urls[2]).toContain("venue=prophetx");
  });

  it("asks for everything with venue=all (the backend includes the best-venue strategy)", async () => {
    await getDemoTrades("all");
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain("venue=all");
    expect(urls[0]).not.toContain("strategy_id");
  });
});

describe("best-venue trades", () => {
  it("carry their book and alternatives into the view", () => {
    const view = toTradeView({
      demo_trade_id: "t",
      opportunity_id: "o",
      event_id: "e",
      market_id: "m",
      selection: "HOME",
      strategy_id: BEST_STRATEGY_ID,
      strategy_version: "1.0.0",
      status: "open",
      opened_at: "2026-12-02T08:00:00Z",
      closed_at: null,
      stake: 0.998,
      quantity: 1.96,
      entry_price: 0.51,
      settlement_price: null,
      net_pnl: null,
      gross_pnl: null,
      payout: null,
      return_fraction: null,
      entry_expected_return: 0.04,
      is_simulated: true,
      data_environment: "live",
      venue: "prophetx",
      market: { market_id: "m", market_type: "SPREAD", period: "FULL_GAME", strike: "-2.5", is_live: false, venue: "prophetx", venue_ticker: "x", yes_side: "HOME" },
      entry_alternatives: [
        { venue: "prophetx", qualified: true, reason: "r", market_type: "TOTAL", strike: "44.5", side: "OVER" },
        { venue: "novig", qualified: false, reason: "stale reference", market_type: "MONEY", strike: null, side: "HOME" },
        { venue: "kalshi", qualified: true, reason: "r", ask: "0.52", ev_per_contract: "0.01", expected_profit: "0.02", market_type: "SPREAD", strike: "-2.5", side: "HOME" }
      ]
    } as unknown as DemoTradeDto);
    expect(view.bookLabel).toBe("ProphetX");
    expect(view.isBestVenue).toBe(true);
    expect(view.strategyKind).toBe("Best venue");
    // The chosen book's own other lines are dropped; the same line comes first, others are named.
    expect(view.alternatives.map((a) => [a.bookLabel, a.lineLabel])).toEqual([
      ["Kalshi", null],
      ["Novig", "ML HOME"]
    ]);
  });
});
