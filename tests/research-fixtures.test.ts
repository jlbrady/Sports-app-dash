import { describe, expect, it } from "vitest";

import {
  fixtureOpportunities,
  fixturePerformanceSeries,
  fixturePerformanceSummary,
  fixtureOpportunityObservations,
  fixtureTrades
} from "@/lib/research/fixtures";

const EPSILON = 0.001;

describe("research fixtures are internally consistent", () => {
  it("satisfies the contract's trade maths for every settled trade", () => {
    for (const trade of fixtureTrades) {
      const quantity = trade.stake / trade.entry_price;
      expect(Math.abs(quantity - trade.quantity)).toBeLessThan(0.01);

      if (trade.settlement_price === null) {
        expect(trade.net_pnl).toBeNull();
        continue;
      }

      const payout = quantity * trade.settlement_price;
      const gross = payout - trade.stake;
      const net = gross - (trade.entry_fee_per_contract ?? 0) * quantity;

      expect(Math.abs(payout - (trade.payout ?? 0))).toBeLessThan(0.01);
      expect(Math.abs(gross - (trade.gross_pnl ?? 0))).toBeLessThan(0.01);
      expect(Math.abs(net - (trade.net_pnl ?? 0))).toBeLessThan(0.01);
      expect(Math.abs(net / trade.stake - (trade.return_fraction ?? 0))).toBeLessThan(EPSILON);
    }
  });

  it("aggregates the performance summary from the same trades", () => {
    const settled = fixtureTrades.filter((trade) => trade.net_pnl !== null);
    const totalNet = settled.reduce((total, trade) => total + (trade.net_pnl ?? 0), 0);
    const totalStake = settled.reduce((total, trade) => total + trade.stake, 0);

    expect(Math.abs(totalNet - fixturePerformanceSummary.realized_net_pnl)).toBeLessThan(0.01);
    expect(Math.abs(totalStake - fixturePerformanceSummary.total_staked)).toBeLessThan(0.01);
    expect(
      Math.abs(fixturePerformanceSummary.realized_net_pnl / fixturePerformanceSummary.total_staked - fixturePerformanceSummary.realized_return_fraction)
    ).toBeLessThan(EPSILON);
    expect(fixturePerformanceSummary.open_trades).toBe(
      fixtureTrades.filter((trade) => trade.status === "open").length
    );
    expect(fixturePerformanceSummary.wins).toBe(
      fixtureTrades.filter((trade) => trade.status === "won").length
    );
    expect(fixturePerformanceSummary.losses).toBe(
      fixtureTrades.filter((trade) => trade.status === "lost").length
    );
  });

  it("builds the series as a running cumulative of its buckets", () => {
    let running = 0;

    for (const point of fixturePerformanceSeries) {
      running += point.incremental_net_pnl;
      expect(Math.abs(running - point.cumulative_realized_net_pnl)).toBeLessThan(0.01);
    }

    expect(
      Math.abs(running - fixturePerformanceSummary.realized_net_pnl)
    ).toBeLessThan(0.01);
  });

  it("uses UTC ISO timestamps everywhere", () => {
    for (const trade of fixtureTrades) {
      expect(trade.opened_at.endsWith("Z")).toBe(true);

      if (trade.closed_at) {
        expect(trade.closed_at.endsWith("Z")).toBe(true);
      }
    }
  });

  it("keeps the observation timeline explicitly synthetic", () => {
    expect(fixtureOpportunityObservations.length).toBeGreaterThan(1);

    for (const observation of fixtureOpportunityObservations) {
      expect(observation.data_environment).toBe("synthetic");
      expect(observation.observed_at.endsWith("Z")).toBe(true);
      expect(observation.opportunity_id).not.toBeNull();
    }
  });

  it("documents that the fixture timeline covers exactly the canonical example opportunity", () => {
    const opportunityIds = new Set(
      fixtureOpportunityObservations.map((observation) => observation.opportunity_id)
    );

    // Only one opportunity has history in the fixture payload, which is why the UI must say so
    // rather than claiming the other rows have no observations at all.
    expect(opportunityIds.size).toBe(1);

    const [opportunityId] = [...opportunityIds];
    const target = fixtureOpportunities.find((item) => item.opportunity_id === opportunityId);

    expect(target?.status).toBe("active");
    expect(target?.observation_count).toBe(fixtureOpportunityObservations.length);
    expect(target?.data_environment).toBe("synthetic");
  });
});
