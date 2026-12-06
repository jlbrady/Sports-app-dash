import { describe, expect, it } from "vitest";

import {
  countPositiveExpectedReturns,
  defaultOpportunityFilters,
  describeMissingObservationHistory,
  filterOpportunities,
  formatCurrency,
  formatEdgePoints,
  formatMarketLabel,
  formatObservationCount,
  formatPercentFromDecimal,
  formatPeriodLabel,
  formatQuoteAge,
  formatSelectionLabel,
  formatSignedPercentFromDecimal,
  sortOpportunities,
  toOpportunityView,
  toObservationListItemView,
  toPerformanceView,
  toTradeView
} from "@/lib/research/adapter";
import {
  fixtureObservationItems,
  fixtureOpportunities,
  fixturePerformanceSeries,
  fixturePerformanceSummary,
  fixtureTrades
} from "@/lib/research/fixtures";
import type { MarketDto } from "@/lib/research/types";

const totalMarket: MarketDto = {
  market_id: "mkt_test_total",
  market_type: "TOTAL",
  period: "FULL_GAME",
  strike: "8.5",
  is_live: false,
  venue: "kalshi",
  venue_ticker: "KXTEST",
  yes_side: null
};

describe("research formatting (contract units → display)", () => {
  it("renders probabilities and edges as percentage points, never raw decimals", () => {
    expect(formatPercentFromDecimal(0.034)).toBe("3.4%");
    expect(formatSignedPercentFromDecimal(0.0412)).toBe("+4.1%");
    expect(formatSignedPercentFromDecimal(-0.035)).toBe("-3.5%");
    expect(formatEdgePoints(0.0495)).toBe("+5.0 pts");
    expect(formatPercentFromDecimal(null)).toBe("not provided");
  });

  it("formats money with an explicit sign when asked", () => {
    expect(formatCurrency(172.22222222, { signed: true })).toBe("+$172.22");
    expect(formatCurrency(-102.85714286, { signed: true })).toBe("-$102.86");
    expect(formatCurrency(400)).toBe("$400.00");
    expect(formatCurrency(null)).toBe("not provided");
  });

  it("describes quote age in human terms", () => {
    expect(formatQuoteAge(63.5)).toBe("64s old");
    expect(formatQuoteAge(300)).toBe("5.0m old");
    expect(formatQuoteAge(null)).toBe("age unknown");
  });

  it("builds market labels from contract fields and hides the full-game default", () => {
    expect(formatMarketLabel(totalMarket)).toBe("Total 8.5");
    expect(formatMarketLabel({ ...totalMarket, period: "FIRST_HALF" })).toBe("Total 8.5 · 1st half");
    expect(formatMarketLabel(fixtureOpportunities[0].market)).toBe("Moneyline");
    expect(formatMarketLabel(undefined)).toBe("market not provided");
    expect(formatPeriodLabel("FULL_GAME")).toBe("");
    expect(formatPeriodLabel("SECOND_QUARTER")).toBe("2nd quarter");
  });

  it("prefers the backend's selection_label and falls back to a local heuristic", () => {
    expect(formatSelectionLabel("OVER", totalMarket)).toBe("Over 8.5");

    const view = toOpportunityView(fixtureOpportunities[0]);
    expect(view.selectionLabel).toBe(fixtureOpportunities[0].selection_label);
  });

  it("shows a spread with the selected side's own signed line (bug hunt H10)", () => {
    // Strikes are home-anchored: +1.5 with AWAY selected means the away team at -1.5.
    const spread: MarketDto = { ...totalMarket, market_type: "SPREAD", strike: "1.5" };
    const teams = { home_participant: "Detroit Lions", away_participant: "Kansas City Chiefs" };

    expect(formatMarketLabel(spread, "AWAY")).toBe("Spread");
    expect(formatSelectionLabel("AWAY", spread, teams)).toBe("Kansas City Chiefs -1.5");
    expect(formatSelectionLabel("HOME", spread, teams)).toBe("Detroit Lions +1.5");
    expect(formatSelectionLabel("HOME", { ...spread, strike: "-4.5" }, teams)).toBe("Detroit Lions -4.5");
    expect(formatMarketLabel(spread)).toBe("Spread 1.5"); // no side known: the stored strike
  });
});

describe("research view models", () => {
  it("maps an observation census row with backend decision provenance", () => {
    const view = toObservationListItemView(fixtureObservationItems[1]);

    expect(view.scopeLabel).toBe("Census");
    expect(view.decisionLabel).toBe("Diagnostic only");
    expect(view.researchDecisionLabel).toBe("No research candidate");
    expect(view.eventName).toContain("Demo");
    expect(view.rawEdgePoints).toContain("pts");
  });

  it("maps a canonical opportunity DTO without re-deriving quantitative values", () => {
    const dto = fixtureOpportunities[0];
    const view = toOpportunityView(dto);
    const latest = dto.latest_observation!;

    expect(view).toMatchObject({
      id: dto.opportunity_id,
      eventName: dto.event!.display_name,
      league: dto.event!.league,
      statusLabel: "Active",
      statusTone: "live",
      marketLabel: "Moneyline",
      marketPricePercent: `${(latest.market_price * 100).toFixed(1)}%`,
      fairProbabilityPercent: `${(latest.fair_probability! * 100).toFixed(1)}%`,
      edgePoints: `+${(latest.probability_edge! * 100).toFixed(1)} pts`,
      expectedReturnPercent: `-${Math.abs(latest.expected_return! * 100).toFixed(1)}%`,
      observationCount: dto.observation_count,
      tradeCount: dto.trade_count,
      statusReason: dto.status_reason,
      quoteSource: latest.source,
      environmentLabel: "Synthetic"
    });
    expect(view.expectedReturn).toBe(latest.expected_return);
    expect(view.bestExpectedReturnPercent).toBe(
      formatSignedPercentFromDecimal(dto.best_expected_return ?? null)
    );
  });

  it("maps trades using backend-computed P&L", () => {
    const won = fixtureTrades.find((trade) => trade.status === "won")!;
    const view = toTradeView(won);

    expect(view).toMatchObject({
      id: won.demo_trade_id,
      statusLabel: "Won",
      settlementLabel: "settled 1 (won)",
      netPnlLabel: formatCurrency(won.net_pnl, { signed: true }),
      returnPercentLabel: formatSignedPercentFromDecimal(won.return_fraction),
      isSimulated: true
    });
    expect(view.netPnlValue).toBe(won.net_pnl);
    expect(view.sport).toBe(won.event?.sport);
    expect(view.league).toBe(won.event?.league);
  });

  it("labels observed quotes separately from assumed paper fills and settlement evidence", () => {
    const trade = fixtureTrades[0];
    const view = toTradeView({
      ...trade,
      entry_source: "owls_insight",
      entry_observed_at: "2026-09-18T12:05:30Z",
      entry_quote_age_seconds: 12,
      entry_available_liquidity: 640,
      entry_fees_total: 1.25,
      execution_assumption: "assumed_taker_fill_at_observed_ask",
      settlement_status: "unresolved",
      settlement_source: "kalshi_market_result",
      settlement_observed_at: null,
      settlement_note: "authoritative result unavailable"
    });

    expect(view.entrySourceLabel).toBe("owls_insight");
    expect(view.entryObservedAtEt).toContain("ET");
    expect(view.entryQuoteAge).toBe("12s old");
    expect(view.entryLiquidityLabel).toContain("640 contracts");
    expect(view.entryFeesLabel).toBe("$1.25 total");
    expect(view.executionAssumptionLabel).toBe("Assumed taker fill at observed ask");
    expect(view.settlementStatusLabel).toBe("Unresolved");
    expect(view.settlementLabel).toContain("no authoritative result");
    expect(view.settlementNote).toBe("authoritative result unavailable");
  });

  it("keeps legacy demo entries honest when execution provenance is absent", () => {
    const view = toTradeView({
      ...fixtureTrades[0],
      entry_source: null,
      execution_assumption: null
    });

    expect(view.executionAssumptionLabel).toContain("assumption not recorded");
    expect(view.entrySourceLabel).toBe("Source not recorded");
    expect(view.settlementStatus).toBe("resolved");
  });

  it("builds a performance view from the canonical summary and series", () => {
    const view = toPerformanceView(fixturePerformanceSummary, fixturePerformanceSeries);

    expect(view.totalNetPnlValue).toBe(fixturePerformanceSummary.realized_net_pnl);
    expect(view.settledTrades).toBe(fixturePerformanceSummary.closed_trades);
    expect(view.won).toBe(fixturePerformanceSummary.wins);
    expect(view.lost).toBe(fixturePerformanceSummary.losses);
    expect(view.series).toHaveLength(fixturePerformanceSeries.length);
    expect(view.series.at(-1)?.cumulativeValue).toBe(
      fixturePerformanceSeries.at(-1)?.cumulative_realized_net_pnl
    );
    expect(view.breakdownByLeague[0]).toMatchObject({
      league: "MLB",
      realizedNetPnlValue: fixturePerformanceSummary.breakdown_by_league?.[0].realized_net_pnl
    });
  });
});

describe("research filtering and sorting", () => {
  const views = fixtureOpportunities.map((item) => toOpportunityView(item));

  it("keeps cost-negative rows by default and filters when a threshold is set", () => {
    const unfiltered = filterOpportunities(views, defaultOpportunityFilters);
    expect(unfiltered).toHaveLength(views.length);

    const positiveOnly = filterOpportunities(views, {
      ...defaultOpportunityFilters,
      minExpectedReturn: 0
    });

    expect(positiveOnly.every((view) => (view.expectedReturn ?? -1) >= 0)).toBe(true);
    expect(positiveOnly.length).toBeLessThan(views.length);
  });

  it("counts only positive net-EV opportunities for the active-page summary", () => {
    expect(countPositiveExpectedReturns(views)).toBe(
      views.filter((view) => view.expectedReturn !== null && view.expectedReturn > 0).length
    );
  });

  it("filters by league and status", () => {
    const mlb = filterOpportunities(views, { ...defaultOpportunityFilters, league: "MLB" });
    expect(mlb).toHaveLength(views.length);

    const baseball = filterOpportunities(views, {
      ...defaultOpportunityFilters,
      sport: "baseball"
    });
    expect(baseball).toHaveLength(views.length);

    const activeOnly = filterOpportunities(views, {
      ...defaultOpportunityFilters,
      status: "active"
    });

    expect(activeOnly.every((view) => view.status === "active")).toBe(true);
    expect(activeOnly).toHaveLength(
      fixtureOpportunities.filter((opportunity) => opportunity.status === "active").length
    );
  });

  it("sorts by expected return, edge and detection time", () => {
    const byEv = sortOpportunities(views, "expectedReturn", "desc");
    const evValues = byEv.map((view) => view.expectedReturn ?? -1);
    expect([...evValues].sort((a, b) => b - a)).toEqual(evValues);

    const byDetected = sortOpportunities(views, "detected", "desc");
    const dates = byDetected.map((view) => new Date(view.lastDetectedAtIso).getTime());
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);
  });
});

describe("observation history copy", () => {
  it("words the backend's authoritative observation count", () => {
    expect(formatObservationCount(0)).toBe("0 observations");
    expect(formatObservationCount(1)).toBe("1 observation");
    expect(formatObservationCount(3)).toBe("3 observations");
  });

  it("reports an empty live result, a genuinely empty record and a failure distinctly", () => {
    expect(describeMissingObservationHistory({ observationCount: 2, source: "python-api" })).toBe(
      "No observation rows were returned for this record."
    );
    expect(describeMissingObservationHistory({ observationCount: 0, source: "stale" })).toBe(
      "No observation rows were returned for this record."
    );
    expect(
      describeMissingObservationHistory({ observationCount: 2, source: "unavailable", error: "boom" })
    ).toBe("Observation history is unavailable: boom.");
  });
});

describe("stale reference rows", () => {
  const view = (referenceValid: boolean, expectedReturn: number) =>
    ({ referenceValid, expectedReturn, eventName: "", lastDetectedAtIso: "", edgeDecimal: 0 }) as never;

  it("are not counted as positive-EV opportunities and sort below current rows", async () => {
    const { countPositiveExpectedReturns, sortOpportunities } = await import("@/lib/research/adapter");
    const rows = [view(false, 0.2), view(true, 0.01), view(true, -0.01)];

    expect(countPositiveExpectedReturns(rows)).toBe(1);
    expect(sortOpportunities(rows, "expectedReturn", "desc").map((row) => row.referenceValid)).toEqual([
      true,
      true,
      false
    ]);
  });
});

describe("strategy labels", () => {
  it("marks maker paper trades and keeps taker trades as taker", async () => {
    const { toTradeView } = await import("@/lib/research/adapter");
    const fixture = (await import("@/lib/research/fixtures/trades.json")).default as {
      items: Parameters<typeof toTradeView>[0][];
    };
    const taker = toTradeView(fixture.items[0]);
    const maker = toTradeView({
      ...fixture.items[0],
      strategy_id: "ssd-paper-maker",
      strategy_version: "1.0.0",
      execution_assumption: "simulated_maker_fill_print_through_bid"
    });

    expect(taker.strategyKind).toBe("Taker");
    expect(maker.strategyKind).toBe("Maker");
    expect(maker.executionAssumptionLabel).toContain("resting bid");
  });

  it("labels a retired-maker stale-reference fill as invalid", async () => {
    const { STALE_FILL_LABEL, toTradeView } = await import("@/lib/research/adapter");
    const fixture = (await import("@/lib/research/fixtures/trades.json")).default as {
      items: Parameters<typeof toTradeView>[0][];
    };
    const stale = toTradeView({
      ...fixture.items[0],
      strategy_id: "ssd-paper-maker",
      entry_audit: "stale_reference_fill"
    });

    expect(stale.lineSourceLabel).toBe(STALE_FILL_LABEL);
  });
});

describe("placeholder fair values", () => {
  it("shows no fair, edge or EV when the Pinnacle reference was unusable", () => {
    const base = fixtureObservationItems[1];
    const view = toObservationListItemView({
      ...base,
      fair_probability: "0.5",
      probability_edge: "0.34",
      raw_edge: "0.34",
      expected_return: "0.3359",
      allowances: { ...(base.allowances ?? {}), fair_valid: false, fair_reason: "missing provider timestamp" }
    });
    expect(view.fairValid).toBe(false);
    expect([view.fairProbabilityPercent, view.edgePoints, view.rawEdgePoints, view.expectedReturnPercent]).toEqual([
      "—",
      "—",
      "—",
      "—"
    ]);
    expect(toObservationListItemView(base).fairValid).toBe(true);
  });
});
