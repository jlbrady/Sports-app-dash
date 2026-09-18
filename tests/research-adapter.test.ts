import { describe, expect, it } from "vitest";

import {
  defaultOpportunityFilters,
  filterOpportunities,
  formatCurrency,
  formatEdgePoints,
  formatMarketLabel,
  formatPercentFromDecimal,
  formatQuoteAge,
  formatSelectionLabel,
  formatSignedPercentFromDecimal,
  sortOpportunities,
  toOpportunityView,
  toPerformanceView,
  toTradeView
} from "@/lib/research/adapter";
import {
  fixtureMarkets,
  fixtureOpportunities,
  fixturePerformanceSeries,
  fixturePerformanceSummary,
  fixtureTrades
} from "@/lib/research/fixtures";

describe("research formatting (contract units → display)", () => {
  it("renders probabilities and edges as percentage points, never raw decimals", () => {
    expect(formatPercentFromDecimal(0.034)).toBe("3.4%");
    expect(formatSignedPercentFromDecimal(0.0412)).toBe("+4.1%");
    expect(formatSignedPercentFromDecimal(-0.0246)).toBe("-2.5%");
    expect(formatEdgePoints(0.0495)).toBe("+5.0 pts");
    expect(formatPercentFromDecimal(null)).toBe("not provided");
  });

  it("formats money with an explicit sign when asked", () => {
    expect(formatCurrency(453.6759, { signed: true })).toBe("+$453.68");
    expect(formatCurrency(-203.8182, { signed: true })).toBe("-$203.82");
    expect(formatCurrency(1170)).toBe("$1,170.00");
    expect(formatCurrency(null)).toBe("not provided");
  });

  it("describes quote age in human terms", () => {
    expect(formatQuoteAge(63.5)).toBe("64s old");
    expect(formatQuoteAge(300)).toBe("5.0m old");
    expect(formatQuoteAge(null)).toBe("age unknown");
  });

  it("builds market and selection labels from contract fields", () => {
    expect(formatMarketLabel(fixtureMarkets[4])).toBe("Total 8.5");
    expect(formatMarketLabel(fixtureMarkets[3])).toBe("Spread -1.5");
    expect(formatMarketLabel(undefined)).toBe("market not provided");
    expect(formatSelectionLabel("OVER", fixtureMarkets[4])).toBe("Over 8.5");
    expect(formatSelectionLabel("YES", fixtureMarkets[0])).toBe("YES");
  });
});

describe("research view models", () => {
  it("maps an opportunity DTO without re-deriving quantitative values", () => {
    const view = toOpportunityView(fixtureOpportunities[0]);

    expect(view).toMatchObject({
      id: "opp_0001_active_football",
      eventName: "UTEP Miners at Michigan Wolverines",
      league: "NCAAF",
      selectionLabel: "YES",
      marketLabel: "Moneyline",
      marketPricePercent: "42.0%",
      fairProbabilityPercent: "46.9%",
      edgePoints: "+5.0 pts",
      expectedReturnPercent: "+4.2%",
      statusLabel: "Active",
      statusTone: "live",
      observationCount: 3
    });
    // The raw decimal is kept for sorting/filtering and still matches the DTO exactly.
    expect(view.expectedReturn).toBe(fixtureOpportunities[0].latest_observation?.expected_return);
  });

  it("maps trades using backend-computed P&L", () => {
    const view = toTradeView(fixtureTrades[1]);

    expect(view).toMatchObject({
      id: "trd_0002_won_knicks",
      statusLabel: "Won",
      netPnlLabel: "+$478.42",
      returnPercentLabel: "+159.5%",
      settlementLabel: "settled 1 (won)",
      isSimulated: true
    });
  });

  it("builds a performance view from summary and series", () => {
    const view = toPerformanceView(fixturePerformanceSummary, fixturePerformanceSeries);

    expect(view.totalNetPnlValue).toBe(453.6759);
    expect(view.settledTrades).toBe(fixturePerformanceSummary.won + fixturePerformanceSummary.lost + fixturePerformanceSummary.push + fixturePerformanceSummary.void);
    expect(view.series).toHaveLength(5);
    expect(view.series.at(-1)?.cumulativeValue).toBe(453.6759);
  });
});

describe("research filtering and sorting", () => {
  const views = fixtureOpportunities.map(toOpportunityView);

  it("filters by league, status and minimum expected return", () => {
    const ncaa = filterOpportunities(views, { ...defaultOpportunityFilters, league: "NCAAF" });
    expect(ncaa.map((view) => view.id)).toEqual(["opp_0001_active_football"]);

    const activeOnly = filterOpportunities(views, { ...defaultOpportunityFilters, status: "active" });
    expect(activeOnly.every((view) => view.status === "active")).toBe(true);

    const strong = filterOpportunities(views, { ...defaultOpportunityFilters, minExpectedReturn: 0.04 });
    expect(strong.every((view) => (view.expectedReturn ?? -1) >= 0.04)).toBe(true);
    expect(strong.some((view) => view.expectedReturn === null)).toBe(false);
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
