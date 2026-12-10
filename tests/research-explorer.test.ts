import { describe, expect, it } from "vitest";

import {
  aggregate,
  allFilters,
  filtersFromQuery,
  filtersToQuery,
  grid,
  leadBand,
  normalQuantile,
  parseBets,
  passes,
  priceBand,
  searchBar,
  sportOf,
  standing,
  strategyRows
} from "@/lib/research/explorer";
import type { ResearchExplorerDto } from "@/lib/research/types";

const COLUMNS = ["strategy_id", "source", "event", "league", "market_type", "venue", "price", "lead_minutes", "net_clv", "net_clv_proportional", "net_pnl"];

function dto(rows: (string | number | null)[][]): ResearchExplorerDto {
  return {
    methodology_version: "explorer-1.0.0",
    clv_methodology_version: "clv-trades-v3",
    generated_at: "2026-12-10T16:00:00Z",
    environment: "live",
    replay_generated_at: "2026-12-10T09:51:00Z",
    min_events_for_evidence: 30,
    columns: COLUMNS,
    events: 4,
    rows,
    counts: {}
  };
}

const ROWS: (string | number | null)[][] = [
  // Two bets on game 0 average to one game figure.
  ["ssd-paper-ev-best", "backfill", 0, "NHL", "MONEY", "kalshi", 0.45, 120, 0.02, 0.025, null],
  ["ssd-paper-ev-best", "backfill", 0, "NHL", "TOTAL", "novig", 0.5, 120, 0.0, 0.0, null],
  ["ssd-paper-ev-best", "backfill", 1, "NCAAB", "SPREAD", "prophetx", 0.25, 30, -0.03, -0.01, null],
  ["ssd-paper-steam", "backfill", 2, "NBA", "MONEY", "kalshi", 0.8, 2000, 0.01, 0.01, null],
  ["ssd-paper-ev-best", "own", 3, "NHL", "MONEY", "novig", 0.45, 400, 0.01, 0.01, 9.1],
  ["ssd-paper-ev-best", "own", 0, "NHL", "MONEY", "novig", 0.45, 100, null, null, null] // unscored
];

describe("research explorer", () => {
  const bets = parseBets(dto(ROWS));

  it("reads rows by column name and skips unscored ones", () => {
    expect(bets).toHaveLength(5);
    expect(bets[0]).toMatchObject({ strategy: "ssd-paper-ev-best", source: "backfill", league: "NHL", market: "MONEY", price: "30–70¢", lead: "1–6 h" });
    expect(bets[4].pnl).toBe(9.1);
    // Column order is never assumed.
    const shuffled = parseBets({ ...dto([[0.02, "NHL", "ssd-paper-ev-best"]]), columns: ["net_clv", "league", "strategy_id"] });
    expect(shuffled[0]).toMatchObject({ clv: 0.02, league: "NHL", strategy: "ssd-paper-ev-best", source: "backfill" });
  });

  it("averages by game first, as the reports do", () => {
    const best = bets.filter((b) => b.source === "backfill" && b.strategy === "ssd-paper-ev-best");
    const f = aggregate(best);
    expect(f.games).toBe(2);
    expect(f.bets).toBe(3);
    expect(f.mean).toBeCloseTo((0.01 + -0.03) / 2, 10); // game 0: (0.02 + 0) / 2
    expect(f.se).toBeCloseTo(Math.sqrt(((0.01 + 0.01) ** 2 + (-0.03 + 0.01) ** 2) / 1 / 2), 10);
    expect(aggregate(best, "proportional").mean).toBeCloseTo((0.0125 - 0.01) / 2, 10);
    expect(aggregate([]).mean).toBeNull();
  });

  it("filters by any combination and leaves the grid's own dimension open", () => {
    const filters = { ...allFilters(bets), league: new Set(["NHL"]) };
    expect(bets.filter((b) => passes(b, filters)).map((b) => b.event)).toEqual([0, 0, 3]);
    const rows = strategyRows(bets, "backfill", filters, "robust");
    const best = rows.find((r) => r.id === "ssd-paper-ev-best")!;
    expect(best.name).toBe("Best venue");
    expect(best.all.games).toBe(2);
    expect(best.filtered.games).toBe(1);
    const g = grid(bets, "backfill", filters, "robust", "league");
    expect(g.columns).toEqual(["NHL"]); // only the leagues toggled in
    const byMarket = grid(bets, "backfill", allFilters(bets), "robust", "market");
    expect(byMarket.columns).toEqual(["MONEY", "SPREAD", "TOTAL"]);
  });

  it("raises the bar with the number of combinations looked at", () => {
    expect(normalQuantile(0.97725)).toBeCloseTo(2, 3);
    expect(searchBar(1)).toBe(2);
    expect(searchBar(20)).toBeCloseTo(3.05, 2); // P(z > 3.05) = 2.3% / 20
    expect(searchBar(100)).toBeCloseTo(3.51, 2);
    const fig = (games: number, z: number) => ({ games, bets: games, mean: 0.01, se: 0.01 / z, z, pnl: null, settled: 0 });
    expect(standing(fig(20, 5), 3)).toBe("early");
    expect(standing(fig(60, 0.5), 3)).toBe("none");
    expect(standing(fig(60, 1.2), 3)).toBe("ahead");
    expect(standing(fig(60, -2.1), 3)).toBe("losing");
    expect(standing(fig(60, 2.5), 3)).toBe("lead");
    expect(standing(fig(60, 3.5), 3)).toBe("lead"); // under 100 games: never more than a lead
    expect(standing(fig(120, 3.5), 3)).toBe("candidate");
  });

  it("bands, sports and the address bar", () => {
    expect([priceBand(0.29), priceBand(0.3), priceBand(0.7), priceBand(0.71)]).toEqual(["Under 30¢", "30–70¢", "30–70¢", "Over 70¢"]);
    expect([leadBand(59), leadBand(60), leadBand(1439), leadBand(1440)]).toEqual(["Under 1 h", "1–6 h", "6–24 h", "24 h+"]);
    expect([sportOf("NCAAB"), sportOf("UCL"), sportOf("XYZ")]).toEqual(["Basketball", "Soccer", "Other"]);
    const all = allFilters(bets);
    const picked = { ...all, league: new Set(["NHL", "NBA"]), market: new Set<string>() };
    const query = filtersToQuery(picked, all);
    expect(query.get("league")).toBe("NHL,NBA");
    expect(query.get("market")).toBe("");
    expect(query.has("venue")).toBe(false);
    query.set("league", "NHL,BOGUS");
    const back = filtersFromQuery(query, all);
    expect([...back.league]).toEqual(["NHL"]); // unknown values dropped
    expect(back.venue.size).toBe(all.venue.size);
  });
});
