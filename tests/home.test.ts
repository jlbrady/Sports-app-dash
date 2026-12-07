import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { WatchChips } from "@/components/home/watch-chips";
import { clock, dayLabel, sameMatch, sameTeam } from "@/lib/home/format";
import { formatEtDateTime } from "@/lib/research/adapter";
import { localizeTimes, validZone, zoneLabel } from "@/lib/time-zone";
import { zoneOfRequest } from "@/lib/time-zone-server";
import { buildGames, nickname, phaseOf, scoreOf, streamFor } from "@/lib/home/games";
import { currentEdges, withTeamDetails, type HomeEdge, type HomePosition, type HomeTeam } from "@/lib/home/snapshot";
import { parseScoreboard, type GameScore } from "@/lib/home/scores";
import { embedFrom, parseStreams, type GameStream } from "@/lib/home/streams";

const NOW = Date.parse("2026-12-06T17:00:00Z"); // noon ET, Sunday
const H = 3_600_000;
const iso = (offset: number) => new Date(NOW + offset).toISOString();

function team(overrides: Partial<Parameters<typeof withTeamDetails>[0]> = {}): HomeTeam {
  return withTeamDetails({
    teamKey: "knicks",
    team: "New York Knicks",
    league: "NBA",
    opponent: "Boston Celtics",
    homeAway: "away",
    state: "upcoming",
    startTime: iso(5 * H),
    score: null,
    statusText: null,
    record: "16-8",
    ranking: null,
    standing: "2nd in Atlantic",
    url: null,
    form: ["W", "L"],
    broadcasts: [],
    ...overrides
  });
}

function position(overrides: Partial<HomePosition> = {}): HomePosition {
  return {
    id: "p1",
    event: "New York Knicks at Boston Celtics",
    league: "NBA",
    bet: "Knicks",
    venue: "kalshi",
    price: 0.4,
    cost: 10,
    expectedPnl: 0.3,
    startsAt: iso(5 * H),
    settledAt: null,
    state: "open",
    netPnl: null,
    real: true,
    ...overrides
  };
}

describe("home formatting", () => {
  it("labels tomorrow by calendar day across daylight-saving changes", () => {
    // 23:30 EST Sat Mar 7 2026: DST starts Mar 8, so +24 h lands on Mar 9.
    const springNight = Date.parse("2026-03-08T04:30:00Z");
    expect(dayLabel("2026-03-08T17:00:00Z", springNight)).toBe("Tomorrow");
    // 00:30 EDT Sun Nov 1 2026: the day is 25 h long, so +24 h is still Nov 1.
    const fallNight = Date.parse("2026-11-01T04:30:00Z");
    expect(dayLabel("2026-11-02T17:00:00Z", fallNight)).toBe("Tomorrow");
    expect(dayLabel("2026-11-01T17:00:00Z", fallNight)).toBe("Today");
  });

  it("matches teams loosely but never a different school", () => {
    expect(sameTeam("Michigan Basketball", "Michigan")).toBe(true);
    expect(sameTeam("Michigan", "Michigan Wolverines")).toBe(true);
    expect(sameTeam("Michigan", "Michigan State")).toBe(false);
    expect(sameTeam("Rangers", "New York Rangers")).toBe(true);
    expect(sameTeam("New York Rangers", "New York Knicks")).toBe(false);
    expect(sameMatch(["Boston Bruins", "New York Rangers"], ["New York Rangers", "Boston Bruins"])).toBe(true);
  });

  it("shortens club names but keeps college schools whole", () => {
    expect(nickname("Portland Trail Blazers", "NBA")).toBe("Trail Blazers");
    expect(nickname("Phoenix Suns", "NBA")).toBe("Suns");
    expect(nickname("Michigan State", "NCAAB")).toBe("Michigan State");
    expect(nickname("Michigan Basketball", "NCAAMB")).toBe("Michigan");
  });
});

describe("viewer time zone", () => {
  const at = "2026-12-06T18:00:00Z";

  it("shows times in the viewer's zone, labelled, and Eastern until it is known", () => {
    expect(clock(at)).toBe("1:00 PM");
    expect(clock(at, "America/Los_Angeles")).toBe("10:00 AM");
    expect(formatEtDateTime(at)).toBe("Dec 6, 1:00 PM ET");
    expect(formatEtDateTime(at, "America/Chicago")).toBe("Dec 6, 12:00 PM CT");
    expect(formatEtDateTime(at, "Europe/Berlin")).toBe("Dec 6, 7:00 PM GMT+1");
    expect(zoneLabel("UTC", new Date(at))).toBe("UTC");
    // "Tomorrow" is by the viewer's calendar: 11 PM Pacific is already tomorrow in New York.
    const lateWest = Date.parse("2026-12-07T07:00:00Z");
    expect(dayLabel("2026-12-07T18:00:00Z", lateWest, "America/Los_Angeles")).toBe("Tomorrow");
    expect(dayLabel("2026-12-07T18:00:00Z", lateWest, "America/New_York")).toBe("Today");
  });

  it("rewrites timestamps inside backend text, e.g. the Owls window reset", () => {
    expect(localizeTimes("Window resets 2026-12-07T06:51:48.073008Z")).toBe("Window resets Dec 7, 1:51 AM ET");
    expect(localizeTimes("Window resets 2026-12-07T06:51:48+00:00", "America/Los_Angeles")).toBe("Window resets Dec 6, 10:51 PM PT");
    expect(localizeTimes("2,112 of 2,160 used (98%)")).toBe("2,112 of 2,160 used (98%)");
    expect(localizeTimes(null)).toBeNull();
  });

  it("accepts only real zone names from the cookie", () => {
    expect(validZone("America/Denver")).toBe("America/Denver");
    expect(validZone("Not/AZone")).toBeNull();
    expect(validZone("x; Path=/")).toBeNull();
    expect(validZone(undefined)).toBeNull();
    const request = (cookie: string) => new Request("https://example.test/", { headers: { cookie } });
    expect(zoneOfRequest(request("ssd-session=abc; ssd-tz=America%2FPhoenix"))).toBe("America/Phoenix");
    expect(zoneOfRequest(request("ssd-tz=%E0%A4%A"))).toBe("America/New_York");
    expect(zoneOfRequest(request(""))).toBe("America/New_York");
  });
});

describe("home games", () => {
  it("folds a favourite's game, its bets and edges into one game, both favourites included", () => {
    const knicks = team();
    const celtics = team({ teamKey: "celtics", team: "Boston Celtics", opponent: "New York Knicks", homeAway: "home" });
    const games = buildGames({
      teams: [knicks, celtics],
      positions: [position()],
      edges: []
    });
    expect(games).toHaveLength(1);
    expect(games[0].favourites.map((t) => t.teamKey)).toEqual(["knicks", "celtics"]);
    expect(games[0].positions).toHaveLength(1);
  });

  it("says live only when the feed does, and awaiting result once a game is long over", () => {
    const live = buildGames({ teams: [team({ state: "live", startTime: iso(-H), score: { team: 50, opponent: 48 } })], positions: [], edges: [] })[0];
    expect(phaseOf(live, NOW)).toBe("live");
    // Knicks away: score is away 50, home 48.
    expect(scoreOf(live)).toEqual({ away: 50, home: 48 });

    const started = buildGames({ teams: [], positions: [position({ startsAt: iso(-H) })], edges: [] })[0];
    expect(phaseOf(started, NOW)).toBe("started");

    const over = buildGames({ teams: [], positions: [position({ startsAt: iso(-5 * H) })], edges: [] })[0];
    expect(phaseOf(over, NOW)).toBe("awaiting");
  });
});

describe("live scores", () => {
  const espn = {
    events: [
      {
        date: iso(-H),
        competitions: [
          {
            date: iso(-H),
            status: { type: { state: "in", shortDetail: "HT" } },
            competitors: [
              { homeAway: "home", score: "1", team: { displayName: "Tottenham Hotspur" } },
              { homeAway: "away", score: "0", team: { displayName: "Arsenal" } }
            ]
          }
        ]
      },
      { competitions: [{ status: { type: { state: "pre" } }, competitors: [{ homeAway: "home", score: "0", team: { displayName: "A" } }, { homeAway: "away", team: { displayName: "B" } }] }] },
      { competitions: [{ status: { type: { state: "weird" } }, competitors: [] }] }
    ]
  };

  it("reads ESPN's scoreboard: teams, state, status and score (none before kick-off)", () => {
    const scores = parseScoreboard("EPL", espn);
    expect(scores).toHaveLength(2);
    expect(scores[0]).toMatchObject({ league: "EPL", away: "Arsenal", home: "Tottenham Hotspur", state: "in", detail: "HT", score: { away: 0, home: 1 }, featured: true });
    expect(scores[1].score).toBeNull();
    expect(parseScoreboard("EPL", null)).toEqual([]);
  });

  it("adds a featured game in play with nothing on it, and puts scores on listed games", () => {
    const [arsenal] = parseScoreboard("EPL", espn);
    const unfeatured: GameScore = { ...arsenal, league: "NCAAB", away: "Marist", home: "Iona", featured: false };
    // Listed the other way round (home first): the score must follow the teams.
    const listed = position({ event: "Iona at Marist", league: "NCAAB", startsAt: iso(-H) });
    const games = buildGames({ teams: [], positions: [listed], edges: [], scores: [arsenal, unfeatured, { ...arsenal, away: "X", home: "Y", featured: false }] });
    expect(games.map((g) => `${g.away} at ${g.home}`).sort()).toEqual(["Arsenal at Tottenham Hotspur", "Iona at Marist"]);
    const iona = games.find((g) => g.away === "Iona")!;
    expect(phaseOf(iona, NOW)).toBe("live");
    expect(scoreOf(iona)).toEqual({ away: 1, home: 0 });
    const spurs = games.find((g) => g.away === "Arsenal")!;
    expect(phaseOf(spurs, NOW)).toBe("live");
    expect(scoreOf(spurs)).toEqual({ away: 0, home: 1 });
    // Over: a game with a bet waits for its result; one without is not added at all.
    const over = buildGames({ teams: [], positions: [listed], edges: [], scores: [{ ...unfeatured, state: "post", detail: "Final" }, { ...arsenal, state: "post" }] });
    expect(over).toHaveLength(1);
    expect(phaseOf(over[0], NOW)).toBe("awaiting");
  });
});

describe("current edges", () => {
  it("keeps only a positive expected return at the latest quote, best first", () => {
    const edge = (id: string, ev: number | null): HomeEdge => ({
      id, event: "A at B", home: "B", away: "A", league: "NBA", startsAt: null, market: "Moneyline", selection: "A", book: "kalshi", price: 0.5, fair: 0.5, ev
    });
    // Still "active" on the backend, but the price moved: −1% and 0 are not edges now.
    expect(currentEdges([edge("a", 0.01), edge("b", -0.01), edge("c", 0), edge("d", null), edge("e", 0.04)]).map((e) => e.id)).toEqual(["e", "a"]);
  });
});

describe("ppv.st streams", () => {
  const payload = {
    streams: [
      {
        category: "Basketball",
        streams: [
          { name: "Washington Wizards vs. New York Knicks", uri_name: "nba/2026-12-06/wsh-ny", starts_at: NOW / 1000, ends_at: NOW / 1000 + 10_800, always_live: 0, iframe: "https://player.example/embed/nba/2026-12-06/wsh-ny" },
          { name: "NBA TV", uri_name: "nba-tv", starts_at: 0, ends_at: 0, always_live: 1 },
          { name: "Bad Path at Somewhere", uri_name: "../../x?y=1", starts_at: NOW / 1000, always_live: 0 }
        ]
      },
      { category: "24/7 Streams", streams: [{ name: "24/7 South Park", uri_name: "247-south-park", always_live: 1 }] }
    ]
  };

  it("keeps real games only and builds the stream page link", () => {
    const streams = parseStreams(payload);
    expect(streams).toHaveLength(1);
    expect(streams[0]).toMatchObject({
      teams: ["Washington Wizards", "New York Knicks"],
      url: "https://ppv.st/live/nba/2026-12-06/wsh-ny",
      startsAt: new Date(NOW).toISOString(),
      embedUrl: "https://player.example/embed/nba/2026-12-06/wsh-ny"
    });
    // Only a plain https player is ever framed.
    expect(embedFrom("http://player.example/x")).toBeNull();
    expect(embedFrom("javascript:alert(1)")).toBeNull();
    expect(embedFrom("https://user:pw@player.example/x")).toBeNull();
    expect(embedFrom(42)).toBeNull();
    expect(parseStreams(null)).toEqual([]);
    expect(parseStreams({ streams: "nope" })).toEqual([]);
  });

  it("matches a game to its stream by both teams and a nearby start", () => {
    const [stream] = parseStreams(payload);
    const game = { away: "Washington Wizards", home: "New York Knicks", startsAt: iso(30 * 60_000) };
    expect(streamFor(game, [stream])).toBe(stream);
    expect(streamFor({ ...game, startsAt: iso(30 * H) }, [stream])).toBeNull();
    expect(streamFor({ ...game, startsAt: null }, [stream])).toBeNull();
    const michigan: GameStream = { title: "Michigan State at Indiana", teams: ["Michigan State", "Indiana"], startsAt: iso(0), endsAt: null, url: "https://ppv.st/live/x" };
    expect(streamFor({ away: "Michigan", home: "Indiana", startsAt: iso(0) }, [michigan])).toBeNull();
  });
});

describe("watch chips", () => {
  it("links channels to their streaming apps in a new tab and marks a usual channel", () => {
    const html = renderToStaticMarkup(
      createElement(WatchChips, {
        team: team({ broadcasts: [{ name: "ESPN", inferred: false }, { name: "MSG", inferred: true }], url: "https://www.espn.com/nba/game/_/gameId/1" })
      })
    );
    expect(html).toContain('href="https://www.espn.com/watch/"');
    expect(html).toContain('href="https://www.msgplus.tv/"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("usual");
    expect(html).toContain("Usually on MSG");
    expect(html).toContain("Gamecast");
  });

  it("falls back to the league package, and never links a channel with no known app", () => {
    expect(renderToStaticMarkup(createElement(WatchChips, { team: team() }))).toContain("NBA League Pass");
    const html = renderToStaticMarkup(createElement(WatchChips, { team: team({ broadcasts: [{ name: "MyMi", inferred: false }] }) }));
    expect(html).toContain("MyMi");
    expect(html).not.toContain("<a");
  });

  it("plays the stream in an overlay that sends no referrer and always offers a new tab", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("components/home/stream-overlay.tsx", "utf8");
    expect(source).toContain('referrerPolicy="no-referrer"');
    expect(source).toContain("Open in new tab");
    // Unsandboxed by owner decision (the player refuses any sandbox); the overlay says so.
    expect(source).toContain("its ads may open new tabs");
    // Its bar fades after a few seconds and comes back on the pointer.
    expect(source).toMatch(/HIDE_AFTER_MS = 3_000/);
    expect(source).toContain("onMouseMove={showBar}");
  });

  it("adds the ppv.st stream without sending a referrer", () => {
    const stream: GameStream = { title: "Knicks game", teams: ["A", "B"], startsAt: null, endsAt: null, url: "https://ppv.st/live/nba/x" };
    const html = renderToStaticMarkup(createElement(WatchChips, { team: null, stream }));
    expect(html).toContain('href="https://ppv.st/live/nba/x"');
    expect(html).toContain('referrerPolicy="no-referrer"');
    expect(html).toContain("ppv.st");
  });
});
