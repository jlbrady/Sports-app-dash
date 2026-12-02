import { describe, expect, it } from "vitest";

import { trackedTeamMap, trackedTeams } from "@/config/tracked-teams";
import { pickEspnCandidate, type EspnEvent } from "@/lib/sports/sources/espn";

describe("NFL teams on the board", () => {
  it("tracks the Jets, Giants and Patriots through ESPN", () => {
    const expected = { jets: 20, giants: 19, patriots: 17 } as const;
    for (const [key, espnId] of Object.entries(expected)) {
      const team = trackedTeamMap.get(key as keyof typeof expected);
      expect(team?.league).toBe("NFL");
      expect(team?.espnTeamId).toBe(espnId);
      expect(team?.espnSportPath).toBe("football/nfl");
      expect(team?.defaultSources).toEqual({ score: "espn", schedule: "espn", broadcast: "espn" });
    }
    expect(new Set(trackedTeams.map((team) => team.order)).size).toBe(trackedTeams.length);
  });

  it("picks the next Jets game from an ESPN schedule", () => {
    const jets = trackedTeamMap.get("jets")!;
    const events: EspnEvent[] = [
      {
        id: "1",
        date: "2026-12-06T18:00Z",
        competitions: [
          {
            competitors: [
              { id: "20", homeAway: "home", team: { id: "20", displayName: "New York Jets" } },
              { id: "17", homeAway: "away", team: { id: "17", displayName: "New England Patriots" } }
            ],
            broadcasts: [{ names: ["CBS"], market: "national" }],
            status: { type: { state: "pre" } }
          }
        ]
      }
    ];
    const candidate = pickEspnCandidate(events, jets, new Date("2026-12-02T12:00:00Z"));
    expect(candidate?.opponent).toContain("Patriots");
    expect(candidate?.homeAway).toBe("home");
    expect(candidate?.state).toBe("upcoming");
  });
});
