import { describe, expect, it } from "vitest";

import { withUsualChannel } from "@/lib/sports/reconcile";
import { espnGameUrl, espnMarket } from "@/lib/sports/sources/espn";
import { extractNcaaJsonEndpoint } from "@/lib/sports/sources/ncaa";
import { leaguePackage, watchLink } from "@/lib/sports/watch-links";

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


describe("review fixes", () => {
  it("never guesses the regional network when any national feed, streaming included, is listed", () => {
    const prime = [{ name: "Prime Video", kind: "streaming" as const, market: "national" as const }];
    expect(withUsualChannel(prime, "MSG", "away")).toEqual(prime);
  });


  it("reads ncaa.com's json array only, falling back to its last URL", () => {
    const renamed =
      '"other":"https:\\/\\/sdataprod.ncaa.com?meta=Elsewhere" "json":["https:\\/\\/sdataprod.ncaa.com?meta=A","https:\\/\\/sdataprod.ncaa.com?meta=NCAA_contests_web"]';
    expect(extractNcaaJsonEndpoint(renamed)).toBe("https://sdataprod.ncaa.com?meta=NCAA_contests_web");
  });
});
