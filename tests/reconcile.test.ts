import { describe, expect, it } from "vitest";

import { reconcileDashboard } from "@/lib/sports/reconcile";
import { makeCandidate, makeSnapshot } from "./test-utils";

describe("reconcileDashboard", () => {
  it("prefers live MLB data for the Yankees and merges the official metadata", () => {
    const snapshots = [
      makeSnapshot(
        "mlb",
        {
          yankees: makeCandidate({
            teamKey: "yankees",
            state: "live",
            opponent: "Boston Red Sox",
            homeAway: "home",
            startTime: "2026-04-01T19:05:00-04:00",
            score: { team: 3, opponent: 2 },
            broadcasts: [{ name: "YES Network", kind: "tv", market: "home" }],
            scoreSource: "mlb",
            scheduleSource: "mlb",
            broadcastSource: "mlb"
          })
        },
        { stale: false }
      ),
      makeSnapshot(
        "espn",
        {
          yankees: makeCandidate({
            teamKey: "yankees",
            state: "upcoming",
            opponent: "Boston Red Sox",
            homeAway: "home",
            startTime: "2026-04-01T19:05:00-04:00",
            broadcasts: [{ name: "ESPN+", kind: "streaming", market: "national" }],
            scoreSource: "espn",
            scheduleSource: "espn",
            broadcastSource: "espn"
          })
        },
        { stale: true }
      )
    ];

    const payload = reconcileDashboard(snapshots, "2026-04-01T18:00:00.000Z");
    const yankees = payload.teams.find((team) => team.teamKey === "yankees");

    expect(yankees).toMatchObject({
      state: "live",
      opponent: "Boston Red Sox",
      homeAway: "home",
      startTime: "2026-04-01T19:05:00-04:00",
      score: { team: 3, opponent: 2 },
      sources: {
        score: "mlb",
        schedule: "mlb",
        broadcast: "mlb"
      },
      sourceStatus: "fresh"
    });
    expect(yankees?.broadcasts).toEqual([{ name: "YES Network", kind: "tv", market: "home" }]);
  });

  it("flags MLB teams as source-error when the league feed fails without a candidate", () => {
    const snapshots = [
      makeSnapshot("mlb", {}, { stale: true, error: "MLB feed timeout" }),
      makeSnapshot("nba", {}, { stale: false }),
      makeSnapshot("nhl", {}, { stale: false }),
      makeSnapshot("ncaa", {}, { stale: false }),
      makeSnapshot("mgoblue", {}, { stale: false }),
      makeSnapshot("espn", {}, { stale: false })
    ];

    const payload = reconcileDashboard(snapshots, "2026-04-01T18:00:00.000Z");
    const yankees = payload.teams.find((team) => team.teamKey === "yankees");
    const knicks = payload.teams.find((team) => team.teamKey === "knicks");

    expect(yankees).toMatchObject({
      state: "source-error",
      broadcasts: [],
      sourceStatus: "stale"
    });
    expect(knicks).toMatchObject({
      state: "season-complete",
      sourceStatus: "fresh"
    });
  });
});
