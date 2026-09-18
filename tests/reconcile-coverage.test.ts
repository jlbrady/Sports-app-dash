import { describe, expect, it } from "vitest";

import { reconcileDashboard } from "@/lib/sports/reconcile";
import { makeCandidate, makeSnapshot } from "./test-utils";

describe("reconcile source-coverage semantics", () => {
  it("keeps a team fresh when a degraded source is covered by another fresh relevant source", () => {
    const snapshots = [
      makeSnapshot("nba", {}, { stale: true, error: "cdn.nba.com returned 403" }),
      makeSnapshot("espn", {
        knicks: makeCandidate({
          teamKey: "knicks",
          state: "upcoming",
          opponent: "Miami Heat",
          homeAway: "home",
          startTime: "2026-10-22T23:30:00-04:00",
          broadcasts: [{ name: "MSG", kind: "tv", market: "home" }],
          scoreSource: "espn",
          scheduleSource: "espn",
          broadcastSource: "espn"
        })
      })
    ];

    const knicks = reconcileDashboard(snapshots, "2026-09-17T12:00:00.000Z").teams.find(
      (team) => team.teamKey === "knicks"
    );

    expect(knicks).toMatchObject({
      state: "upcoming",
      sourceStatus: "fresh",
      sources: { score: "espn", schedule: "espn", broadcast: "espn" }
    });
  });

  it("marks a team stale when the degraded source is the one supplying its data", () => {
    const snapshots = [
      makeSnapshot("nhl", {
        rangers: makeCandidate({
          teamKey: "rangers",
          state: "upcoming",
          opponent: "New Jersey Devils",
          homeAway: "home",
          startTime: "2026-09-21T23:00:00Z",
          scoreSource: "nhl",
          scheduleSource: "nhl",
          broadcastSource: "nhl"
        })
      }, { stale: true, error: "NHL feed timeout" }),
      makeSnapshot("espn", {})
    ];

    const rangers = reconcileDashboard(snapshots, "2026-09-17T12:00:00.000Z").teams.find(
      (team) => team.teamKey === "rangers"
    );

    expect(rangers).toMatchObject({ state: "upcoming", sourceStatus: "stale" });
  });

  it("attaches season context even when the team has no game in the watch window", () => {
    const snapshots = [
      makeSnapshot("espn", {
        "michigan-football": null,
        yankees: makeCandidate({
          teamKey: "yankees",
          state: "upcoming",
          opponent: "Arizona Diamondbacks",
          homeAway: "away",
          startTime: "2026-09-19T01:40:00Z",
          scoreSource: "espn",
          scheduleSource: "espn",
          context: {
            record: "88-64",
            ranking: null,
            standing: "2nd in AL East",
            lastResult: null,
            recentResults: []
          }
        })
      })
    ];

    const yankees = reconcileDashboard(snapshots, "2026-09-17T12:00:00.000Z").teams.find(
      (team) => team.teamKey === "yankees"
    );

    expect(yankees?.seasonContext).toMatchObject({ record: "88-64", standing: "2nd in AL East" });
  });
});
