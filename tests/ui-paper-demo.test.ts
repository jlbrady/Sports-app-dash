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
  environmentLabel: "Live",
  lineSourceLabel: "Alternate line",
  entryAskLabel: "45¢",
  quantityLabel: "22.22",
  feePerContractLabel: "1.76¢",
  evPerContractLabel: "+0.45¢",
  evPerContractValue: 0.0045,
  expectedPnlLabel: "+$0.10",
  expectedPnlValue: 0.1,
  startsAtEt: "Nov 14, 7:00 PM ET",
  startsAtIso: "2026-11-15T00:00:00Z",
  openedAtIso: "2026-11-13T23:00:00Z"
};

describe("paper demo presentation", () => {
  it("labels every research route as simulated", () => {
    const markup = renderToStaticMarkup(
      createElement(ResearchLayout, { children: createElement("div", null, "content") })
    );

    expect(markup).toContain("Simulated · no real orders");
    expect(markup).toContain("Positions are simulated $10 taker");
  });

  it("separates open estimates from settled results and shows the reference line", () => {
    const settled: TradeView = {
      ...trade,
      id: "trd_settled",
      status: "won",
      statusLabel: "Won",
      netPnlLabel: "+$12.03",
      netPnlValue: 12.03,
      closedAtEt: "Nov 14, 10:00 PM ET",
      settlementStatus: "resolved"
    };
    const markup = renderToStaticMarkup(createElement(TradesTable, { trades: [trade, settled] }));

    expect(markup).toContain("Open positions (1)");
    expect(markup).toContain("Settled (1)");
    expect(markup).toContain("EV / ct");
    expect(markup).toContain("+0.45¢");
    expect(markup).toContain("Exp. P&amp;L");
    expect(markup).toContain("Alternate line");
    expect(markup).toContain("Unresolved");
    expect(markup).toContain("Realized P&amp;L");
    expect(markup).toContain("+$12.03");
    expect(markup).toContain("model estimates, not results");
  });

  it("shows an honest empty state when no trade exists", () => {
    const markup = renderToStaticMarkup(createElement(TradesTable, { trades: [] }));

    expect(markup).toContain("No open positions");
    expect(markup).toContain("No settled trades yet");
  });

  it("renders a per-group breakdown with realized P&L only for settled rows", () => {
    const markup = renderToStaticMarkup(
      createElement(PerformanceBreakdown, {
        title: "By reference line",
        groupHeader: "Reference line",
        rows: [
          {
            sport: "",
            league: "Main line",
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
          },
          {
            sport: "",
            league: "Alternate line",
            totalTrades: 1,
            openTrades: 1,
            closedTrades: 0,
            wins: 0,
            losses: 0,
            pushes: 0,
            voids: 0,
            totalStakeLabel: "$0.00",
            realizedNetPnlLabel: "$0.00",
            realizedNetPnlValue: 0,
            returnPercentLabel: "0.0%"
          }
        ]
      })
    );

    expect(markup).toContain("By reference line");
    expect(markup).toContain("Main line");
    expect(markup).toContain("+$4.00");
    // An unsettled group shows a dash, never a fake $0.00 result.
    expect(markup).not.toContain("$0.00");
  });
});
