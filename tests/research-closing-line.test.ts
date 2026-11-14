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
  it("never presents fixture P&L as a result", () => {
    const kpi = toRealizedPnlKpi({ realizedNetPnl: 54.6, closedTrades: 4, source: "fixtures", environment: "live" });

    expect(kpi.value).toBe("Unavailable");
    expect(kpi.detail).toContain("synthetic");
    expect(kpi.tone).toBe("warning");
  });

  it("distinguishes an empty live ledger from break-even", () => {
    const kpi = toRealizedPnlKpi({ realizedNetPnl: 0, closedTrades: 0, source: "python-api", environment: "live" });

    expect(kpi.value).toBe("No settled trades");
  });

  it("formats settled live results", () => {
    const kpi = toRealizedPnlKpi({ realizedNetPnl: -3.5, closedTrades: 2, source: "python-api", environment: "live" });

    expect(kpi.value).toBe("-$3.50");
    expect(kpi.tone).toBe("negative");
  });
});
