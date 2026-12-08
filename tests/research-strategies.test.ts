import { describe, expect, it } from "vitest";

import { RESEARCH_STRATEGY_LABELS } from "@/lib/research/books";
import { STRATEGY_CATALOGUE, buildStrategyBoard, judge, type ClvFigure } from "@/lib/research/strategies";
import type { ClosingLineCohortDto, TradeClosingLineReportDto } from "@/lib/research/types";

const fig = (mean: number, se: number, games: number): ClvFigure => ({ label: "", tone: "flat", games, mean, se });

const cohort = (mean: number | null, se: number | null, games: number, awaiting = 0): ClosingLineCohortDto => ({
  candidates: games + awaiting,
  awaiting_close: awaiting,
  censored: 0,
  closed: games,
  closed_events: games,
  mean_net_clv_by_event: mean,
  standard_error_by_event: se,
  mean_net_clv: mean,
  median_net_clv: mean,
  positive_share: null,
  mean_entry_raw_edge: null,
  mean_fair_move: null,
  sample_sufficient: games >= 30
});

describe("strategy evidence against the fixed bar", () => {
  it("judges own bets from 30 games, else the backfill", () => {
    expect(judge(fig(-0.004, 0.006, 9), fig(0.0039, 0.0032, 60)).basis).toBe("backfill");
    expect(judge(fig(-0.004, 0.002, 40), fig(0.0039, 0.0032, 60)).basis).toBe("own bets");
    expect(judge(null, null)).toMatchObject({ basis: "none", verdict: "No closed games yet" });
  });

  it("says plainly where each strategy stands", () => {
    expect(judge(null, fig(0.001, 0.001, 12)).verdict).toBe("Too early: 12 of 100 games");
    expect(judge(null, fig(0.0039, 0.0032, 60)).verdict).toBe("Ahead, not proven (1.2 SE; needs 2)");
    expect(judge(null, fig(0.006, 0.002, 60)).verdict).toBe("Promising: needs 40 more games");
    expect(judge(null, fig(0.006, 0.002, 120))).toMatchObject({ verdict: "Clears the bar: beats the close", tone: "pos", progress: 1 });
    expect(judge(null, fig(-0.0071, 0.0018, 188)).verdict).toBe("Losing to the close");
    expect(judge(null, fig(-0.0022, 0.0012, 145)).verdict).toBe("No edge shown yet");
  });
});

describe("strategy board", () => {
  const report = {
    by_strategy: { "ssd-paper-ev-best": cohort(-0.0055, 0.0025, 176, 27), "ssd-paper-ev": cohort(-0.0058, 0.0021, 180) },
    by_research_strategy: { "ssd-paper-steam": cohort(0.012, 0.01, 3, 1) },
    research_replay: {
      methodology_version: "replay-1.0.0",
      generated_at: "2026-12-08T17:29:00Z",
      coverage: {},
      check_against_live_best: { live_events: 230, same_bet: 183 },
      by_strategy: {
        "ssd-paper-steam": {
          trades: 64, closed: 62, censored: 0, awaiting_close: 2, closed_events: 60,
          mean_net_clv_by_event: 0.0039, standard_error_by_event: 0.0032, median_net_clv: 0.0026,
          positive_share: 0.58, mean_fair_move: -0.0023, sample_sufficient: true
        },
        "ssd-paper-ev-best": {
          trades: 224, closed: 200, censored: 15, awaiting_close: 27, closed_events: 177,
          mean_net_clv_by_event: -0.0053, standard_error_by_event: 0.0025, median_net_clv: -0.003,
          positive_share: 0.4, mean_fair_move: -0.009, sample_sufficient: true,
          mean_net_clv_by_event_with_bounds: -0.007, censored_line_moved: { against: 10, for: 2 }
        }
      }
    }
  } as unknown as TradeClosingLineReportDto;

  it("lists every strategy once, by what it is for", () => {
    const board = buildStrategyBoard({ tradeClv: report, performance: null, live: { armed: true, netPnl: 23.84, todayPnl: 7.21, openPositions: 4 } });
    expect(board.sections.map((x) => x.tier)).toEqual(["live", "paper", "test", "retired"]);
    const ids = board.sections.flatMap((x) => x.strategies.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(Object.keys(STRATEGY_CATALOGUE).sort());
    // Every research strategy the site knows is on the board.
    for (const id of Object.keys(RESEARCH_STRATEGY_LABELS)) expect(ids).toContain(id);
    expect(board.testing).toBe(Object.keys(RESEARCH_STRATEGY_LABELS).length);
  });

  it("marks the strategy real money copies and its state", () => {
    const on = buildStrategyBoard({ tradeClv: report, performance: null, live: { armed: true, netPnl: 0, todayPnl: 0, openPositions: 0 } });
    expect(on.sections[0].strategies[0]).toMatchObject({ id: "ssd-paper-ev-best", status: "REAL MONEY ON", statusTone: "hot" });
    const off = buildStrategyBoard({ tradeClv: report, performance: null, live: { armed: false, netPnl: 0, todayPnl: 0, openPositions: 0 } });
    expect(off.sections[0].strategies[0].status).toBe("REAL MONEY OFF · PAPER");
    expect(buildStrategyBoard({ tradeClv: report, performance: null, live: null }).sections[0].strategies[0].status).toBe("REAL MONEY: UNKNOWN");
  });

  it("shows own bets and backfill side by side and names the test nearest the bar", () => {
    const board = buildStrategyBoard({ tradeClv: report, performance: null, live: null });
    const steam = board.sections[2].strategies.find((s) => s.id === "ssd-paper-steam")!;
    expect(steam.own?.label).toBe("+1.20¢ ± 1.00¢");
    expect(steam.own?.tone).toBe("dim"); // 3 games: not coloured
    expect(steam.backfill?.label).toBe("+0.39¢ ± 0.32¢");
    expect(steam.evidence.basis).toBe("backfill");
    expect(board.leader).toEqual({ name: "Pinnacle moved 2¢+ first", label: "1.2 SE · 60 g" });
    const best = board.sections[0].strategies[0];
    expect(best.backfill?.note).toBe("−0.70¢ counting 10 bets whose line moved too far to score");
    expect(board.replayCheck).toContain("183 of 230");
  });

  it("works with no data at all", () => {
    const board = buildStrategyBoard({ tradeClv: null, performance: null, live: null });
    expect(board.sections.every((x) => x.strategies.every((s) => s.evidence.basis === "none"))).toBe(true);
    expect(board.leader).toBeNull();
  });
});
