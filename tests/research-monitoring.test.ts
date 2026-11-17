import { describe, expect, it } from "vitest";

import { toMonitoringView } from "@/lib/research/adapter";
import type { MonitoringDto } from "@/lib/research/types";

function dto(overrides: Partial<MonitoringDto["runner"]> = {}, prospective = {}): MonitoringDto {
  return {
    runner: {
      status: "running",
      stale: true,
      stale_after_seconds: 600,
      updated_at: "2026-09-18T12:04:00Z",
      heartbeat_age_seconds: 725.4,
      last_success_at: "2026-09-18T12:00:00Z",
      cycles_completed: 34,
      cycles_failed: 2,
      consecutive_failures: 1,
      stop_requested: false,
      budget: {
        limits: { owls: 30, kalshi_rest: 40, websocket: 1 },
        spent: { owls: 30, kalshi_rest: 3, websocket: 1 },
        remaining: { owls: 0, kalshi_rest: 37, websocket: 0 },
        window_started_at: "2026-09-18T06:00:00Z",
        window_seconds: 21600,
        next_window_at: "2026-09-18T12:00:00Z",
        rollovers: 2
      },
      state_dir: "data/runner/live",
      ...overrides
    },
    prospective: {
      decisions: 3,
      rejected: 2,
      open: 1,
      settled: 0,
      unfilled: 0,
      uncertain_fills: 1,
      realized_net_pnl: "-1.25",
      max_drawdown: "2.50",
      realized_by_strategy_version: {},
      recent_decisions: [],
      ...prospective
    },
    generated_at: "2026-09-18T12:05:00Z"
  };
}

describe("toMonitoringView", () => {
  it("formats backend values instead of recomputing them", () => {
    const view = toMonitoringView(dto());

    expect(view.statusLabel).toBe("Running");
    expect(view.cyclesLabel).toBe("34 completed / 2 failed");
    expect(view.heartbeatLabel).toBe("725s old");
    expect(view.budgetRows).toEqual([
      { provider: "owls", spent: 30, limit: 30, remaining: 0, usedPercent: 100 },
      { provider: "kalshi_rest", spent: 3, limit: 40, remaining: 37, usedPercent: 7.5 },
      { provider: "websocket", spent: 1, limit: 1, remaining: 0, usedPercent: 100 }
    ]);
    expect(view.budgetWindowLabel).toContain("Resets");
    expect(view.budgetRolloversLabel).toBe("2");
    expect(view.paperRows.map((row) => row.label)).toContain("Uncertain fills");
    expect(view.paperRows.find((row) => row.label === "Max drawdown")?.value).toContain("2.50");
  });

  it("treats a live claim with an old heartbeat as a problem, not a healthy state", () => {
    const view = toMonitoringView(dto({ stale: true }));
    expect(view.stale).toBe(true);
    expect(view.statusTone).toBe("negative");
  });

  it("surfaces the last persisted worker failure and its time", () => {
    const view = toMonitoringView(
      dto({
        last_failure_at: "2026-09-18T12:03:00Z",
        last_failure: "RuntimeError: provider backup failed"
      })
    );

    expect(view.lastFailure).toBe("RuntimeError: provider backup failed");
    expect(view.lastFailureAtLabel).toContain("ET");
  });

  it("surfaces recent prospective decisions instead of only counts", () => {
    const view = toMonitoringView(
      dto(
        {},
        {
          recent_decisions: [
            {
              decision_key: "key-1",
              decided_at: "2026-09-18T12:00:00Z",
              decision: "rejected",
              reason: "net edge did not clear the threshold",
              expected_value_per_contract: "-0.012",
              assumed_execution: "taker"
            }
          ]
        }
      )
    );

    expect(view.prospectiveDecisions[0]).toMatchObject({
      decisionLabel: "Rejected",
      executionLabel: "taker",
      expectedValueLabel: "-1.2%"
    });
  });

  it("reports an exhausted budget as degraded", () => {
    const view = toMonitoringView(
      dto({
        status: "budget_exhausted",
        stale: false,
        consecutive_failures: 0,
        heartbeat_age_seconds: 12
      })
    );
    expect(view.statusLabel).toBe("Budget exhausted");
    expect(view.statusTone).toBe("negative");
  });

  it("describes a supervised wait for the next budget window", () => {
    const view = toMonitoringView(
      dto({
        status: "waiting_budget",
        stale: false,
        consecutive_failures: 0,
        heartbeat_age_seconds: 12
      })
    );
    expect(view.statusLabel).toBe("Waiting for next budget window");
    expect(view.statusTone).toBe("neutral");
  });

  it("surfaces persisted per-league coverage and explicit gaps", () => {
    const view = toMonitoringView({
      ...dto(),
      paper_coverage: {
        generated_at: "2026-11-14T03:37:36Z",
        leagues: [
          {
            sport: "icehockey",
            league: "NHL",
            events: 15,
            observations: 90,
            fresh_eligible_markets: 44,
            positive_net_ev_candidates: 0,
            paper_entries: 0,
            rejection_reasons: [{ reason: "net edge below threshold", count: 44 }],
            settlement_coverage: "supported_full_game_binary",
            coverage_gap: "Kalshi discovery pagination incomplete"
          }
        ],
        unsupported: [
          { sport: "soccer", league: "EPL", reason: "three-way moneyline not modeled" }
        ]
      }
    });

    expect(view.coverageRows[0]).toMatchObject({
      league: "NHL",
      freshEligibleMarkets: 44,
      positiveNetEvCandidates: 0,
      coverageGap: "Kalshi discovery pagination incomplete"
    });
    expect(view.coverageRows[0].rejectionSummary).toContain("net edge below threshold");
    expect(view.unsupportedCoverage[0]).toContain("three-way moneyline");
  });

  it("says never rather than implying activity when nothing has run", () => {
    const view = toMonitoringView(
      dto(
        {
          status: "never_started",
          stale: false,
          consecutive_failures: 0,
          heartbeat_age_seconds: null,
          last_success_at: null,
          cycles_completed: 0,
          cycles_failed: 0,
          budget: {
            limits: { owls: 30, kalshi_rest: 40, websocket: 1 },
            spent: { owls: 0, kalshi_rest: 0, websocket: 0 },
            remaining: { owls: 30, kalshi_rest: 40, websocket: 1 }
          }
        },
        {
          decisions: 0,
          rejected: 0,
          open: 0,
          settled: 0,
          uncertain_fills: 0,
          realized_net_pnl: "0",
          max_drawdown: "0"
        }
      )
    );
    expect(view.statusLabel).toBe("Never started");
    expect(view.lastSuccessLabel).toBe("never");
    expect(view.heartbeatLabel).toBe("no heartbeat yet");
    expect(view.statusTone).toBe("neutral");
  });

  it("shows no P&L rows for an unused prospective ledger (bug hunt M11)", () => {
    const unused = toMonitoringView(
      dto({}, { in_use: false, decisions: 0, realized_net_pnl: "0", max_drawdown: "0" })
    );
    expect(unused.prospectiveInUse).toBe(false);
    expect(unused.paperRows).toEqual([]);
    // older backends omit in_use: an empty ledger is still treated as unused
    expect(toMonitoringView(dto({}, { decisions: 0 })).prospectiveInUse).toBe(false);
    expect(toMonitoringView(dto()).prospectiveInUse).toBe(true);
  });
});
