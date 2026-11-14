import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ResearchLayout from "@/app/research/layout";
import { PerformanceBreakdown } from "@/components/research/performance-breakdown";
import { TradesTable } from "@/components/research/trades-table";
import type { TradeView } from "@/lib/research/types";

const trade: TradeView = {
  id: "trd_demo",
  strategyLabel: "ssd-paper-ev-v1 v1",
  eventName: "Away at Home",
  sport: "icehockey",
  league: "NHL",
  marketLabel: "Moneyline",
  selectionLabel: "Home",
  status: "open",
  statusLabel: "Open",
  statusTone: "live",
  stakeLabel: "$10.00",
  entryPricePercent: "45.0%",
  entryExpectedReturnPercent: "+2.0%",
  settlementLabel: "unresolved — no authoritative result",
  payoutLabel: "not provided",
  grossPnlLabel: "not provided",
  netPnlLabel: "not provided",
  netPnlValue: 0,
  returnPercentLabel: "not provided",
  openedAtEt: "Nov 13, 6:00 PM ET",
  closedAtEt: null,
  entrySourceLabel: "owls_insight",
  entryObservedAtEt: "Nov 13, 5:59 PM ET",
  entryQuoteAge: "30s old",
  entryLiquidityLabel: "500 contracts available",
  entryFeesLabel: "$0.08 total",
  executionAssumptionLabel: "Assumed taker fill at observed ask",
  settlementStatus: "unresolved",
  settlementStatusLabel: "Unresolved",
  settlementSourceLabel: "Kalshi market result unavailable",
  settlementObservedAtEt: "—",
  settlementNote: "No authoritative venue result yet.",
  isSimulated: true,
  environment: "live",
  environmentLabel: "Live"
};

describe("paper demo presentation", () => {
  it("keeps a persistent paper-demo label on every research route", () => {
    const markup = renderToStaticMarkup(
      createElement(ResearchLayout, { children: createElement("div", null, "content") })
    );

    expect(markup).toContain("Paper Trading / Demo");
    expect(markup).toContain("No real-money order is submitted");
    expect(markup).toContain("Stored data updates every 60 seconds");
  });

  it("separates observed entry, assumed fill, estimates and settlement evidence", () => {
    const markup = renderToStaticMarkup(createElement(TradesTable, { trades: [trade] }));

    expect(markup).toContain("Observed entry");
    expect(markup).toContain("Assumed fill");
    expect(markup).toContain("Assumed taker fill at observed ask");
    expect(markup).toContain("Est. EV at entry");
    expect(markup).toContain("Settlement evidence");
    expect(markup).toContain("Unresolved");
    expect(markup).toContain("Realized paper P&amp;L");
    expect(markup).toContain("not realized");
  });

  it("renders backend-computed sport and league performance without merging it into totals", () => {
    const markup = renderToStaticMarkup(
      createElement(PerformanceBreakdown, {
        rows: [
          {
            sport: "icehockey",
            league: "NHL",
            totalTrades: 2,
            openTrades: 1,
            closedTrades: 1,
            wins: 1,
            losses: 0,
            pushes: 0,
            voids: 0,
            totalStakeLabel: "$10.00",
            realizedNetPnlLabel: "+$4.00",
            realizedNetPnlValue: 4,
            returnPercentLabel: "+40.0%"
          }
        ]
      })
    );

    expect(markup).toContain("Paper results by sport and league");
    expect(markup).toContain("NHL");
    expect(markup).toContain("+$4.00");
    expect(markup).toContain("Open positions are shown separately");
  });
});
