import { describe, expect, it } from "vitest";

import { extractMgoBlueDomCandidates, parseMgoBlueGames } from "@/lib/sports/sources/mgoblue";

/**
 * Mirrors the SIDEARM markup used by mgoblue.com schedule pages (minified in production,
 * which is why line-based parsing cannot be relied on).
 */
function card({
  stamp,
  opponent,
  location,
  tv,
  score,
  dateDetails,
  date,
  time
}: {
  stamp: string;
  opponent: string;
  location: string;
  tv?: string;
  score?: string;
  dateDetails?: string;
  date?: string;
  time: string;
}) {
  return `
    <div data-test-id="s-game-card-standard__root">
      <span data-test-id="s-stamp__root">${stamp}</span>
      <div data-test-id="s-game-card-standard__header-team-event-info">
        <a data-test-id="s-game-card-standard__header-team-opponent-link">${opponent}</a>
        <div data-test-id="s-game-card-facility-and-location__standard-location-details">${location}</div>
      </div>
      ${tv ? `<div data-test-id="s-game-card-standard__header-tv-and-radio"> TV: ${tv} |  Radio: Network</div>` : ""}
      ${score ? `<div data-test-id="s-game-card-standard__header-game-team-score">${score}</div>` : ""}
      ${dateDetails ? `<div data-test-id="s-game-card-standard__header-game-date-details">${dateDetails}</div>` : ""}
      ${date ? `<div data-test-id="s-game-card-standard__header-game-date">${date}</div>` : ""}
      <div data-test-id="s-game-card-standard__header-game-time">${time}</div>
    </div>
  `;
}

const fixture = `
  <html><body>
    ${card({
      stamp: "vs",
      opponent: "Western Michigan",
      location: "Ann Arbor, Mich.",
      tv: "NBC",
      score: "W, 13-12",
      dateDetails: "Sep 5(Sat)",
      time: "Sep 5(Sat) 7:30 PM"
    })}
    ${card({
      stamp: "vs",
      opponent: "UTEP",
      location: "Ann Arbor, Mich.",
      tv: "Big Ten Network",
      dateDetails: "Sep 19(Sat)",
      time: "Sep 19(Sat) 3:30 PM"
    })}
    ${card({
      stamp: "at",
      opponent: "#11 Oklahoma",
      location: "Norman, Okla.",
      dateDetails: "Sep 26(Sat)",
      time: "Sep 26(Sat) Noon"
    })}
    ${card({
      stamp: "vs",
      opponent: "Eastern Michigan (ex)",
      location: "Ann Arbor, Mich.",
      date: "Oct 11 (Sun)",
      time: "TBA"
    })}
  </body></html>
`;

describe("mgoblue DOM parsing", () => {
  const now = new Date("2026-09-17T12:00:00Z");

  it("extracts opponents, home/away, kickoff, TV, location and results from game cards", () => {
    const games = parseMgoBlueGames(fixture, now);

    expect(games.map((game) => game.opponent)).toEqual([
      "Western Michigan",
      "UTEP",
      "Oklahoma",
      "Eastern Michigan"
    ]);
    expect(games[0]).toMatchObject({
      homeAway: "home",
      broadcast: "NBC",
      location: "Ann Arbor, Mich.",
      scheduledDate: "2026-09-05",
      result: { outcome: "W", teamScore: 13, opponentScore: 12 }
    });
    expect(games[2]).toMatchObject({ homeAway: "away", broadcast: null });
    expect(new Date(games[2].startTime!).toISOString()).toBe("2026-09-26T16:00:00.000Z");
  });

  it("keeps games whose kickoff time is not published yet", () => {
    const games = parseMgoBlueGames(fixture, now);
    const exhibition = games[3];

    expect(exhibition).toMatchObject({
      opponent: "Eastern Michigan",
      scheduledDate: "2026-10-11",
      startTime: null
    });
  });

  it("turns only in-window, unplayed games into candidates", () => {
    const candidates = extractMgoBlueDomCandidates(fixture, "michigan-football", now);

    expect(candidates.map((candidate) => candidate.opponent)).toEqual(["UTEP"]);
    expect(candidates[0]).toMatchObject({
      state: "upcoming",
      homeAway: "home",
      scheduleSource: "mgoblue",
      broadcastSource: "mgoblue",
      statusText: "Ann Arbor, Mich."
    });
    expect(candidates[0].broadcasts).toEqual([
      { name: "Big Ten Network", kind: "tv", market: "national" }
    ]);
  });

  it("includes a date-only game inside the window without inventing a kickoff time", () => {
    const candidates = extractMgoBlueDomCandidates(fixture, "michigan-basketball", new Date("2026-10-08T12:00:00Z"));

    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      teamKey: "michigan-basketball",
      opponent: "Eastern Michigan",
      startTime: null
    });
  });

  it("returns no candidates for markup without game cards", () => {
    expect(extractMgoBlueDomCandidates("<html><body>nothing here</body></html>", "michigan-football", now)).toEqual([]);
  });
});
