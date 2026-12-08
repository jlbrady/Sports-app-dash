import { describe, expect, it } from "vitest";

import { toClosingLineView, toRealizedPnlKpi } from "@/lib/research/adapter";
import type { ClosingLineItemDto, ClosingLineReportDto } from "@/lib/research/types";

function item(overrides: Partial<ClosingLineItemDto> = {}): ClosingLineItemDto {
  return {
    opportunity_id: "opp_1",
    event_id: "evt_1",
    market_id: "mkt_1",
    event_name: "Baylor Bears at BYU Cougars",
    sport: "americanfootball",
    league: "NCAAF",
    market_type: "TOTAL",
    strike: 52.5,
    selection: "OVER",
    venue_ticker: "KXNCAAFTOTAL-26NOV14BAYBYU-53",
    scheduled_start: "2026-11-14T20:30:00Z",
    data_environment: "live",
    status: "closed",
    entry_observation_id: "obs_1",
    entry_observed_at: "2026-11-14T03:55:00Z",
    entry_ask: 0.41,
    entry_fee_per_contract: 0.02,
    entry_fair_probability: 0.4417,
    entry_raw_edge: 0.0317,
    entry_net_edge: -0.0283,
    close_observation_id: "obs_2",
    close_observed_at: "2026-11-14T20:20:00Z",
    close_minutes_before_start: 10,
    close_fair_probability: 0.44,
    close_ask: 0.43,
    gross_clv: 0.03,
    net_clv: 0.01,
    fair_move: -0.0017,
    venue_move: 0.02,
    ...overrides
  };
}

function report(overrides: Partial<ClosingLineReportDto["summary"]> = {}, items = [item()]): ClosingLineReportDto {
  return {
    methodology_version: "clv-v1",
    generated_at: "2026-11-14T21:00:00Z",
    environment: "live",
    lookback_days: 30,
    close_window_minutes: 30,
    min_events_for_evidence: 30,
    entry_rule: "first fee-clearing observation",
    close_rule: "last valid observation before start",
    summary: {
      candidates: 38,
      awaiting_close: 37,
      censored: 0,
      closed: 1,
      closed_events: 1,
      mean_net_clv_by_event: 0.01,
      standard_error_by_event: null,
      mean_net_clv: 0.01,
      median_net_clv: 0.01,
      positive_share: 1,
      mean_entry_raw_edge: 0.0317,
      mean_fair_move: -0.0017,
      sample_sufficient: false,
      ...overrides
    },
    by_league: {},
    by_family: {},
    items
  };
}

describe("toClosingLineView", () => {
  it("formats backend values in cents and never tones an insufficient sample as a win", () => {
    const view = toClosingLineView(report());

    expect(view.methodologyVersion).toBe("clv-v1");
    expect(view.sampleSufficient).toBe(false);
    expect(view.sampleLabel).toContain("Not evidence yet");
    expect(view.meanByEventLabel).toBe("+1.0¢ per contract");
    expect(view.meanByEventTone).toBe("neutral");
    expect(view.items[0]).toMatchObject({
      marketLabel: "TOTAL 52.5 · OVER",
      entryAskLabel: "41.0¢",
      entryFeeLabel: "2.0¢",
      entryRawEdgeLabel: "+3.2¢",
      netClvLabel: "+1.0¢",
      statusLabel: "Closed"
    });
  });

  it("reports the absence of closes instead of a zero mean", () => {
    const view = toClosingLineView(
      report(
        { closed: 0, closed_events: 0, mean_net_clv_by_event: null, positive_share: null },
        [item({ status: "awaiting_close", close_fair_probability: null, net_clv: null })]
      )
    );

    expect(view.meanByEventLabel).toBe("No closed candidates yet");
    expect(view.positiveShareLabel).toBe("—");
    expect(view.items[0].netClvLabel).toBe("—");
    expect(view.items[0].statusLabel).toBe("Awaiting close");
  });

  it("tones a sufficient sample by sign and shows its standard error", () => {
    const view = toClosingLineView(
      report({ closed_events: 40, sample_sufficient: true, mean_net_clv_by_event: -0.004, standard_error_by_event: 0.002 })
    );

    expect(view.meanByEventLabel).toBe("-0.4¢ ± 0.2¢ per contract");
    expect(view.meanByEventTone).toBe("negative");
  });
});

describe("toRealizedPnlKpi", () => {
  it("shows Unavailable rather than any number when the API failed", () => {
    const kpi = toRealizedPnlKpi({ realizedNetPnl: null, closedTrades: 0, source: "unavailable" });

    expect(kpi.value).toBe("Unavailable");
    expect(kpi.tone).toBe("warning");
  });

  it("distinguishes an empty live ledger from break-even", () => {
    const kpi = toRealizedPnlKpi({ realizedNetPnl: 0, closedTrades: 0, source: "python-api" });

    expect(kpi.value).toBe("None settled");
  });

  it("formats settled live results", () => {
    const kpi = toRealizedPnlKpi({ realizedNetPnl: -3.5, closedTrades: 2, source: "python-api" });

    expect(kpi.value).toBe("-$3.50");
    expect(kpi.tone).toBe("negative");
  });
});

describe("strategy 2.0.0 presentation", () => {
  it("shows trade EV in cents and expected P&L as contracts × EV", async () => {
    const { toTradeView } = await import("@/lib/research/adapter");
    const view = toTradeView({
      demo_trade_id: "trd_1",
      opportunity_id: "opp_1",
      event_id: "evt_1",
      market_id: "mkt_1",
      selection: "OVER",
      strategy_id: "ssd-paper-ev",
      strategy_version: "2.0.0",
      status: "open",
      opened_at: "2026-11-14T10:00:00Z",
      closed_at: null,
      stake: 10,
      quantity: 24.390243,
      entry_price: 0.41,
      entry_fair_probability: 0.4317,
      entry_probability_edge: 0.0217,
      entry_expected_return: 0.0045,
      entry_fee_per_contract: 0.0172,
      settlement_price: null,
      payout: null,
      gross_pnl: null,
      net_pnl: null,
      return_fraction: null,
      is_simulated: true,
      data_environment: "live",
      entry_line_source: "alternate"
    });

    expect(view.entryAskLabel).toBe("41¢");
    expect(view.evPerContractLabel).toBe("+0.45¢");
    expect(view.feePerContractLabel).toBe("1.72¢");
    expect(view.expectedPnlLabel).toBe("+$0.11");
    expect(view.lineSourceLabel).toBe("Alternate line");
  });

  it("splits closing-line evidence by reference line", () => {
    const cohort = {
      candidates: 3,
      awaiting_close: 0,
      censored: 0,
      closed: 3,
      closed_events: 2,
      mean_net_clv_by_event: -0.012,
      standard_error_by_event: 0.004,
      mean_net_clv: -0.01,
      median_net_clv: -0.01,
      positive_share: 0.33,
      mean_entry_raw_edge: 0.025,
      mean_fair_move: -0.01,
      sample_sufficient: false
    };
    const view = toClosingLineView({
      ...report(),
      by_line_source: { alternate: cohort, main: { ...cohort, mean_net_clv_by_event: 0.003 } }
    });

    expect(view.byLineSource.map((row) => row.label)).toEqual(["Alternate line", "Main line"]);
    expect(view.byLineSource[0].meanLabel).toBe("-1.20¢");
    // Small samples are never coloured as a result.
    expect(view.byLineSource[0].tone).toBe("neutral");
  });
});

describe("paper-trade closing-line rows", () => {
  it("lists overall, valid-only and each split with signed cents and standard error", async () => {
    const { toTradeClosingLineRows } = await import("@/lib/research/adapter");
    const cohort = (mean: number | null, se: number | null, events: number) => ({
      candidates: events + 1,
      awaiting_close: 1,
      censored: 0,
      closed: events,
      closed_events: events,
      mean_net_clv_by_event: mean,
      standard_error_by_event: se,
      mean_net_clv: mean,
      median_net_clv: mean,
      positive_share: null,
      mean_entry_raw_edge: null,
      mean_fair_move: -0.0096,
      sample_sufficient: events >= 30
    });
    const rows = toTradeClosingLineRows({
      methodology_version: "clv-trades-v1",
      generated_at: "2026-11-15T02:00:00Z",
      close_window_minutes: 30,
      min_events_for_evidence: 30,
      summary: cohort(-0.0002, 0.0035, 29),
      clean_summary: cohort(-0.0025, 0.004, 22),
      flagged_summary: cohort(0.43, null, 1),
      by_strategy_version: { "2.1.0": cohort(null, null, 0) },
      by_entry_audit: { withdrawn_reference_line: cohort(0.0073, 0.0069, 7) },
      by_line_source: { main: cohort(-0.0067, 0.0062, 13) },
      by_strategy: { "ssd-paper-lead": cohort(null, null, 0), "ssd-paper-mid": cohort(null, null, 0) },
      by_venue: { novig: cohort(-0.006, 0.003, 40) },
      by_entry_edge: { ">=1c": cohort(0.002, 0.004, 12), "<0.5c": cohort(-0.007, 0.003, 80) },
      by_research_strategy: {
        "ssd-paper-steam": cohort(0.004, 0.006, 5),
        "ssd-paper-late": { ...cohort(null, null, 0), candidates: 0 }
      },
      by_research_filter: {
        baseline: cohort(-0.004, 0.002, 200),
        "ssd-paper-mid": cohort(-0.003, 0.003, 90),
        "ssd-paper-pct": cohort(-0.002, 0.003, 70)
      }
    });

    expect(rows.map((row) => row.label)).toEqual([
      "All paper trades",
      "Valid entries only",
      "Excluded: invalid bets (not counted)",
      "Research: Pinnacle moved first",
      "Research: Prices 30–70¢",
      "v2.1.0",
      "Main line",
      "Novig",
      "Under 0.5¢",
      "1¢ or more",
      "Withdrawn line (invalid)",
      "Pinnacle moved 2¢+ first",
      "All checkable past bets",
      "Prices 30–70¢",
      "1% minimum (not 0.5¢)"
    ]);
    expect(rows.find((row) => row.label === "Pinnacle moved 2¢+ first")?.group).toBe("Research bets");
    expect(rows.find((row) => row.label === "Prices 30–70¢")?.group).toBe("Research re-cut of past bets");
    expect(rows.find((row) => row.label === "Novig")?.group).toBe("Book");
    expect(rows.find((row) => row.label === "Under 0.5¢")?.group).toBe("Edge at entry");
    expect(rows[1].meanLabel).toContain("±");
    expect(rows[2].label).toBe("Excluded: invalid bets (not counted)");
    expect(rows[2].meanLabel).toBe("+43.00¢");
    expect(rows[3].meanLabel).toBe("—");
    expect(
      rows
        .filter((row) => !["Book", "Edge at entry", "Research re-cut of past bets"].includes(row.group))
        .every((row) => row.tone === "neutral")
    ).toBe(true);
    // Colour only once a cohort has enough games (30 events).
    expect(rows.find((row) => row.label === "Prices 30–70¢")?.tone).not.toBe("neutral");
  });

  it("adds the replayed strategies with the best-venue check and the unscorable sensitivity", async () => {
    const { toTradeClosingLineRows, REPLAY_GROUP } = await import("@/lib/research/adapter");
    const summary = (mean: number, events: number, extra = {}) => ({
      trades: events + 2,
      closed: events,
      censored: 2,
      awaiting_close: 0,
      closed_events: events,
      mean_net_clv_by_event: mean,
      standard_error_by_event: 0.0025,
      median_net_clv: mean,
      positive_share: 0.4,
      mean_fair_move: -0.01,
      sample_sufficient: events >= 30,
      ...extra
    });
    const empty = {
      candidates: 0, awaiting_close: 0, censored: 0, closed: 0, closed_events: 0,
      mean_net_clv_by_event: null, standard_error_by_event: null, mean_net_clv: null,
      median_net_clv: null, positive_share: null, mean_entry_raw_edge: null, mean_fair_move: null,
      sample_sufficient: false
    };
    const rows = toTradeClosingLineRows({
      methodology_version: "clv-trades-v3",
      generated_at: "2026-12-08T17:00:00Z",
      close_window_minutes: 30,
      min_events_for_evidence: 30,
      summary: empty,
      clean_summary: empty,
      by_strategy_version: {},
      by_entry_audit: {},
      by_line_source: {},
      research_replay: {
        methodology_version: "replay-1.0.0",
        generated_at: "2026-12-08T17:00:00Z",
        coverage: { scans: 9473 },
        check_against_live_best: { live_events: 228, same_bet: 188 },
        by_strategy: {
          "ssd-paper-ev-best": summary(-0.0055, 176, {
            mean_net_clv_by_event_with_bounds: -0.0072,
            censored_line_moved: { against: 10, for: 2 }
          }),
          "ssd-paper-steam": summary(0.0039, 60)
        }
      }
    });
    const replayed = rows.filter((row) => row.group === REPLAY_GROUP);
    expect(replayed.map((row) => row.label)).toEqual([
      "Best venue (same bet as real on 188 of 228 games) · -0.72¢ with 10 unscorable",
      "Pinnacle moved 2¢+ first"
    ]);
    expect(replayed[0].meanLabel).toBe("-0.55¢ ± 0.25¢");
    expect(replayed[0].trades).toBe(178);
    expect(replayed[1].tone).toBe("positive");
  });
});

describe("closing-line spread labels", () => {
  it("shows an AWAY spread candidate with the away side's line (bug hunt H10)", async () => {
    const { toClosingLineItemView } = await import("@/lib/research/adapter");
    const view = toClosingLineItemView({
      opportunity_id: "o",
      entry_observation_id: "e",
      event_name: "Kansas City Chiefs at Detroit Lions",
      league: "NFL",
      market_type: "SPREAD",
      strike: 1.5,
      selection: "AWAY",
      scheduled_start: "2026-11-22T18:00:00Z",
      status: "closed",
      entry_ask: 0.5,
      entry_fee_per_contract: 0.0175,
      entry_raw_edge: 0.02
    } as never);
    expect(view.marketLabel).toBe("SPREAD -1.5 · AWAY");
  });
});

