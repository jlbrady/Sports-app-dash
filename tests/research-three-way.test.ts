import { describe, expect, it } from "vitest";

import { formatMarketLabel, formatSelectionLabel, isThreeWaySelection } from "@/lib/research/adapter";
import type { MarketDto } from "@/lib/research/types";

const event = { home_participant: "Brighton", away_participant: "Newcastle United" };
const market = (yes_side: string) =>
  ({
    market_id: "mkt_1",
    market_type: "MONEY",
    period: "FULL_GAME",
    strike: null,
    is_live: false,
    venue: "kalshi",
    venue_ticker: `KXEPLGAME-26NOV29BHANEW-${yes_side === "DRAW" ? "TIE" : "BHA"}`,
    yes_side
  }) as unknown as MarketDto;

describe("soccer three-way labels", () => {
  it("name every side of a result contract", () => {
    expect(formatSelectionLabel("DRAW", market("DRAW"), event)).toBe("Draw");
    expect(formatSelectionLabel("NOT_HOME", market("HOME"), event)).toBe("Newcastle United or draw");
    expect(formatSelectionLabel("NOT_AWAY", market("AWAY"), event)).toBe("Brighton or draw");
    expect(formatSelectionLabel("NOT_DRAW", market("DRAW"), event)).toBe("No draw (either team wins)");
  });

  it("call the market a 90-minute match result", () => {
    expect(formatMarketLabel(market("DRAW"), "DRAW")).toBe("Match result (90 min)");
    expect(formatMarketLabel(market("HOME"), "NOT_HOME")).toBe("Match result (90 min)");
    expect(formatMarketLabel(market("HOME"), "HOME")).toBe("Moneyline");
    expect(isThreeWaySelection("HOME")).toBe(false);
    expect(formatSelectionLabel("HOME", market("HOME"), event)).toBe("Brighton");
    expect(formatSelectionLabel("AWAY", market("HOME"), event)).toBe("Newcastle United");
  });
});
