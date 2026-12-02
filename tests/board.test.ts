import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Schedule } from "@/components/board/schedule";
import { TeamTile } from "@/components/board/team-tile";
import { WatchLinks } from "@/components/board/watch-links";
import {
  countdown,
  dayLabel,
  featuredGame,
  formatResult,
  getTeamInitials,
  scheduleDays
} from "@/lib/sports/board-view";
import { withUsualChannel } from "@/lib/sports/reconcile";
import { espnGameUrl, espnMarket } from "@/lib/sports/sources/espn";
import { extractNcaaJsonEndpoint } from "@/lib/sports/sources/ncaa";
import type { DashboardTeam } from "@/lib/sports/types";
import { leaguePackage, watchLink } from "@/lib/sports/watch-links";

const NOW = new Date("2026-12-02T15:00:00Z"); // 10:00 AM ET, Wednesday

function team(overrides: Partial<DashboardTeam> = {}): DashboardTeam {
  return {
    teamKey: "knicks",
    displayName: "New York Knicks",
    league: "NBA",
    state: "upcoming",
    opponent: "Milwaukee Bucks",
    homeAway: "away",
    startTime: "2026-12-03T01:00:00Z",
    score: null,
    broadcasts: [],
    sources: { score: "espn", schedule: "nba", broadcast: "espn" },
    sourceStatus: "fresh",
    ...overrides
  };
}

describe("board view helpers", () => {
  it("labels days in Eastern time", () => {
    expect(dayLabel(new Date("2026-12-03T01:00:00Z"), NOW)).toBe("Today"); // 8 PM ET Dec 2
    expect(dayLabel(new Date("2026-12-04T00:00:00Z"), NOW)).toBe("Tomorrow");
    expect(dayLabel(new Date("2026-12-05T18:00:00Z"), NOW)).toBe("Saturday, Dec 5");
  });

  it("counts down to a start", () => {
    expect(countdown(new Date("2026-12-02T15:20:00Z"), NOW)).toBe("in 20 min");
    expect(countdown(new Date("2026-12-02T18:30:00Z"), NOW)).toBe("in 3 h 30 min");
    expect(countdown(new Date("2026-12-05T15:00:00Z"), NOW)).toBe("in 3 days");
    expect(countdown(new Date("2026-12-02T14:00:00Z"), NOW)).toBe("starting now");
  });

  it("groups live and upcoming games by day, live first, off-season teams out", () => {
    const days = scheduleDays(
      [
        team({ teamKey: "rangers", startTime: "2026-12-04T00:00:00Z" }),
        team(),
        team({ teamKey: "yankees", state: "season-complete", startTime: null }),
        team({ teamKey: "celtics", state: "live", startTime: "2026-12-02T14:30:00Z" })
      ],
      NOW
    );
    expect(days.map((d) => [d.label, d.teams.map((t) => t.teamKey)])).toEqual([
      ["Today", ["celtics", "knicks"]],
      ["Tomorrow", ["rangers"]]
    ]);
  });

  it("features a live game over an earlier upcoming one", () => {
    expect(featuredGame([team(), team({ teamKey: "bruins", state: "live" })])?.teamKey).toBe("bruins");
    expect(featuredGame([team({ state: "season-complete" })])).toBeNull();
  });

  it("formats results and initials", () => {
    expect(
      formatResult({ opponent: "Bulls", homeAway: "away", teamScore: 117, opponentScore: 123, outcome: "L", date: "" })
    ).toBe("L 117-123 at Bulls");
    expect(getTeamInitials("Michigan MBB")).toBe("MM");
    expect(getTeamInitials("   ")).toBe("—");
  });
});

describe("where to watch", () => {
  it("links each channel to the app that streams it, most specific rule first", () => {
    expect(watchLink("ESPN+")?.label).toBe("ESPN+");
    expect(watchLink("ESPN2")?.url).toBe("https://www.espn.com/watch/");
    expect(watchLink("NBC Sports Boston")?.label).toBe("NBC Sports Boston");
    expect(watchLink("Peacock/NBCSN")?.label).toBe("Peacock");
    expect(watchLink("Big Ten Network")?.label).toBe("BTN (Fox One)");
    expect(watchLink("MSG")?.url).toBe("https://www.msgplus.tv/");
    expect(watchLink("NESN")?.label).toBe("NESN 360");
    expect(watchLink("SN1")?.label).toBe("Sportsnet+ (Canada)");
    expect(watchLink("MyMi")).toBeNull();
    expect(leaguePackage("NBA")?.label).toBe("NBA League Pass");
    expect(leaguePackage("NCAAF")).toBeNull();
    expect(leaguePackage("NFL")?.label).toBe("NFL Sunday Ticket");
    expect(watchLink("NFL Network")?.label).toBe("NFL+");
    expect(watchLink("Prime Video")?.label).toBe("Prime Video");
  });

  it("adds the regional network only when no national TV or team-side feed is listed", () => {
    expect(withUsualChannel([], "MSG", "away")).toEqual([
      { name: "MSG", kind: "tv", market: "away", inferred: true }
    ]);
    const national = [{ name: "ESPN", kind: "tv" as const, market: "national" as const }];
    expect(withUsualChannel(national, "MSG", "away")).toEqual(national);
    const own = [{ name: "MSG", kind: "tv" as const, market: "home" as const }];
    expect(withUsualChannel(own, "MSG", "home")).toEqual(own);
    expect(withUsualChannel([], undefined, "home")).toEqual([]);
    expect(withUsualChannel([], "MSG", "neutral")).toEqual([]);
  });

  it("renders channel chips as external links, marks inferred ones, and links the game page", () => {
    const markup = renderToStaticMarkup(
      createElement(WatchLinks, {
        team: team({
          broadcasts: [{ name: "MSG", kind: "tv", market: "away", inferred: true }],
          gameUrl: "https://www.espn.com/nba/game/_/gameId/401910080"
        })
      })
    );
    expect(markup).toContain('href="https://www.msgplus.tv/"');
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noopener noreferrer"');
    expect(markup).toContain("MSG · usual channel");
    expect(markup).toContain("Gamecast");
  });

  it("falls back to the league package when no channel is listed", () => {
    const markup = renderToStaticMarkup(createElement(WatchLinks, { team: team() }));
    expect(markup).toContain("NBA League Pass");
  });
});

describe("source fixes", () => {
  it("reads ESPN's broadcast market in both payload shapes", () => {
    expect(espnMarket({ type: "Home" })).toBe("home");
    expect(espnMarket("away")).toBe("away");
    expect(espnMarket("national")).toBe("national");
    expect(espnMarket(undefined)).toBe("national");
  });

  it("takes the ESPN game page from the event links", () => {
    expect(
      espnGameUrl({
        links: [
          { href: "sportscenter://x-callback-url/showGame?gameId=1" },
          { href: "https://www.espn.com/nba/game/_/gameId/401910080/knicks-bucks" }
        ]
      })
    ).toBe("https://www.espn.com/nba/game/_/gameId/401910080");
    expect(espnGameUrl({ links: [] })).toBeNull();
  });

  it("finds ncaa.com's contests endpoint in the three-URL array (and the old single URL)", () => {
    const three =
      '"json":["https:\\/\\/sdataprod.ncaa.com?meta=NCAA_GetConferences_web\\u0026a=1","https:\\/\\/sdataprod.ncaa.com?meta=NCAA_schedules_games_web\\u0026b=2","https:\\/\\/sdataprod.ncaa.com?meta=GetContests_web\\u0026c=3"]';
    expect(extractNcaaJsonEndpoint(three)).toBe("https://sdataprod.ncaa.com?meta=GetContests_web&c=3");
    const one = '"json":["https:\\/\\/sdataprod.ncaa.com?meta=Old\\u0026x=1"]';
    expect(extractNcaaJsonEndpoint(one)).toBe("https://sdataprod.ncaa.com?meta=Old&x=1");
    expect(extractNcaaJsonEndpoint("<html></html>")).toBeNull();
  });
});

describe("board components", () => {
  it("shows a team tile's record, standing and form even off-season", () => {
    const markup = renderToStaticMarkup(
      createElement(TeamTile, {
        now: NOW,
        team: team({
          teamKey: "yankees",
          league: "MLB",
          state: "season-complete",
          startTime: null,
          opponent: null,
          seasonContext: {
            record: "94-68",
            ranking: null,
            standing: "1st in AL East",
            lastResult: { opponent: "Red Sox", homeAway: "home", teamScore: 5, opponentScore: 2, outcome: "W", date: "2026-09-28T17:05:00Z" },
            recentResults: [
              { opponent: "Red Sox", homeAway: "home", teamScore: 5, opponentScore: 2, outcome: "W", date: "2026-09-28T17:05:00Z" }
            ]
          }
        })
      })
    );
    expect(markup).toContain("94-68");
    expect(markup).toContain("1st in AL East");
    expect(markup).toContain("Last: W 5-2 vs Red Sox");
    expect(markup).toContain("No games in the next seven days");
  });

  it("renders a schedule row with time, matchup and watch links", () => {
    const markup = renderToStaticMarkup(
      createElement(Schedule, {
        now: NOW,
        teams: [team({ broadcasts: [{ name: "ESPN", kind: "tv", market: "national" }] })]
      })
    );
    expect(markup).toContain("Today");
    expect(markup).toContain("8:00 PM ET");
    expect(markup).toContain("at Milwaukee Bucks");
    expect(markup).toContain('href="https://www.espn.com/watch/"');
  });
});

describe("review fixes", () => {
  it("never guesses the regional network when any national feed, streaming included, is listed", () => {
    const prime = [{ name: "Prime Video", kind: "streaming" as const, market: "national" as const }];
    expect(withUsualChannel(prime, "MSG", "away")).toEqual(prime);
  });

  it("labels tomorrow by calendar day across daylight-saving changes", () => {
    // 23:30 EST Sat Mar 7 2026: DST starts Mar 8, so +24 h lands on Mar 9.
    const springNight = new Date("2026-03-08T04:30:00Z");
    expect(dayLabel(new Date("2026-03-08T17:00:00Z"), springNight)).toBe("Tomorrow");
    // 00:30 EDT Sun Nov 1 2026: the day is 25 h long, so +24 h is still Nov 1.
    const fallNight = new Date("2026-11-01T04:30:00Z");
    expect(dayLabel(new Date("2026-11-02T17:00:00Z"), fallNight)).toBe("Tomorrow");
  });

  it("reads ncaa.com's json array only, falling back to its last URL", () => {
    const renamed =
      '"other":"https:\\/\\/sdataprod.ncaa.com?meta=Elsewhere" "json":["https:\\/\\/sdataprod.ncaa.com?meta=A","https:\\/\\/sdataprod.ncaa.com?meta=NCAA_contests_web"]';
    expect(extractNcaaJsonEndpoint(renamed)).toBe("https://sdataprod.ncaa.com?meta=NCAA_contests_web");
  });
});
