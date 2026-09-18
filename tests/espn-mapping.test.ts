import { describe, expect, it } from "vitest";

import { trackedTeamMap } from "@/config/tracked-teams";
import {
  buildEspnSeasonContext,
  espnState,
  pickEspnCandidate,
  selectRecentResults,
  toEspnCandidate,
  type EspnEvent
} from "@/lib/sports/sources/espn";

const michigan = trackedTeamMap.get("michigan-football")!;
const yankees = trackedTeamMap.get("yankees")!;

function makeEvent(overrides: {
  state: "pre" | "in" | "post";
  date: string;
  teamScore?: string;
  opponentScore?: string;
  homeAway?: "home" | "away";
  completed?: boolean;
}): EspnEvent {
  const home = overrides.homeAway !== "away";

  const tracked = {
    id: String(michigan.espnTeamId),
    homeAway: overrides.homeAway ?? "home",
    score: overrides.teamScore,
    curatedRank: { current: 19 },
    team: { id: "130", displayName: "Michigan Wolverines" }
  };

  const opponent = {
    id: "2638",
    homeAway: home ? "away" : "home",
    score: overrides.opponentScore,
    team: { id: "2638", displayName: "UTEP Miners" }
  };

  return {
    date: overrides.date,
    competitions: [
      {
        date: overrides.date,
        competitors: home ? [tracked, opponent] : [opponent, tracked],
        broadcasts: [{ names: ["BTN"] }],
        status: {
          type: {
            state: overrides.state,
            completed: overrides.completed ?? overrides.state === "post",
            shortDetail: "9/19 - 3:30 PM EDT"
          }
        }
      }
    ]
  };
}

describe("espn source mapping", () => {
  it("maps provider states onto candidate states", () => {
    expect(espnState("in")).toBe("live");
    expect(espnState("pre")).toBe("upcoming");
    expect(espnState("post")).toBe("final");
    expect(espnState("weird")).toBeNull();
  });

  it("builds a live candidate with score, opponent and broadcast", () => {
    const candidate = toEspnCandidate(
      makeEvent({ state: "in", date: "2026-09-19T19:30Z", teamScore: "21", opponentScore: "7" }),
      michigan
    );

    expect(candidate).toMatchObject({
      teamKey: "michigan-football",
      state: "live",
      opponent: "UTEP Miners",
      homeAway: "home",
      score: { team: 21, opponent: 7 },
      scoreSource: "espn",
      scheduleSource: "espn",
      broadcastSource: "espn"
    });
    expect(candidate?.broadcasts).toEqual([{ name: "BTN", kind: "tv", market: "national" }]);
  });

  it("ignores events that do not involve the tracked team", () => {
    const event = makeEvent({ state: "upcoming", date: "2026-09-19T19:30Z" });
    const foreign = {
      ...event,
      competitions: [
        {
          ...event.competitions![0],
          competitors: [
            { id: "1", homeAway: "home" as const, team: { id: "1", displayName: "Ohio State Buckeyes" } },
            { id: "2", homeAway: "away" as const, team: { id: "2", displayName: "Penn State Nittany Lions" } }
          ]
        }
      ]
    };

    expect(toEspnCandidate(foreign, michigan)).toBeNull();
  });

  it("prefers a live game over the next scheduled game and skips finished games", () => {
    const events = [
      makeEvent({ state: "post", date: "2026-09-05T23:30Z", teamScore: "13", opponentScore: "12" }),
      makeEvent({ state: "upcoming", date: "2026-09-26T16:00Z" }),
      makeEvent({ state: "in", date: "2026-09-19T19:30Z", teamScore: "10", opponentScore: "3" })
    ];

    const candidate = pickEspnCandidate(events, michigan, new Date("2026-09-19T20:00:00Z"));

    expect(candidate?.state).toBe("live");
    expect(candidate?.score).toEqual({ team: 10, opponent: 3 });
  });

  it("drops upcoming games outside the seven-day window", () => {
    const events = [makeEvent({ state: "upcoming", date: "2026-10-17T16:00Z" })];

    expect(pickEspnCandidate(events, michigan, new Date("2026-09-19T20:00:00Z"))).toBeNull();
  });

  it("derives recent results with outcomes in reverse chronological order", () => {
    const events = [
      makeEvent({ state: "post", date: "2026-09-05T23:30Z", teamScore: "13", opponentScore: "12" }),
      makeEvent({
        state: "post",
        date: "2026-08-30T23:30Z",
        teamScore: "10",
        opponentScore: "17",
        homeAway: "away"
      })
    ];

    const results = selectRecentResults(events, michigan);

    expect(results.map((result) => result.outcome)).toEqual(["W", "L"]);
    expect(results[0]).toMatchObject({
      opponent: "UTEP Miners",
      teamScore: 13,
      opponentScore: 12,
      homeAway: "home"
    });
    expect(results[1].homeAway).toBe("away");
  });

  it("builds season context from record, standing, ranking and results", () => {
    const context = buildEspnSeasonContext({
      team: michigan,
      info: {
        team: {
          record: { items: [{ type: "total", summary: "2-0" }] },
          standingSummary: "1st in Big Ten"
        }
      },
      events: [
        makeEvent({ state: "post", date: "2026-09-05T23:30Z", teamScore: "13", opponentScore: "12" })
      ],
      ranking: { rank: 19, source: "AP Poll" }
    });

    expect(context).toMatchObject({
      record: "2-0",
      standing: "1st in Big Ten",
      ranking: "#19",
      rankingSource: "AP Poll"
    });
    expect(context?.lastResult?.outcome).toBe("W");
  });

  it("falls back to the provider's inline rank and returns null without any context", () => {
    const inline = buildEspnSeasonContext({
      team: michigan,
      info: { team: { rank: { current: 19 } } },
      events: []
    });

    expect(inline?.ranking).toBe("#19");

    const empty = buildEspnSeasonContext({ team: yankees, info: { team: {} }, events: [] });
    expect(empty).toBeNull();
  });
});
