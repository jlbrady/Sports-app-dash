import { describe, expect, it } from "vitest";

import { extractMgoBlueFootballCandidates } from "@/lib/sports/sources/mgoblue";

/**
 * Trimmed reproduction of the mgoblue.com football schedule markup: games are
 * "Game Info" blocks with vs/at, opponent, location, optional TV/result, then the date.
 */
const fixture = `
<div>
  <div>Game Info</div>
  <div>vs</div>
  <div>Western Michigan</div>
  <div>Ann Arbor, Mich.</div>
  <div>TV: NBC</div>
  <div>|</div>
  <div>Radio:</div>
  <div>Learfield Michigan Sports Network</div>
  <div>W,</div>
  <div>13-12</div>
  <div>Sep 5</div>
  <div>(Sat)</div>
  <div>7:30 PM</div>
  <div>Game Center</div>
  <div>Game Info</div>
  <div>vs</div>
  <div>UTEP</div>
  <div>Ann Arbor, Mich.</div>
  <div>TV: Big Ten Network</div>
  <div>|</div>
  <div>Radio:</div>
  <div>Learfield Michigan Sports Network</div>
  <div>Sep 19</div>
  <div>(Sat)</div>
  <div>3:30 PM</div>
  <div>Game Center</div>
  <div>Game Info</div>
  <div>at</div>
  <div>#11 Oklahoma</div>
  <div>Norman, Okla.</div>
  <div>Radio:</div>
  <div>Learfield Michigan Sports Network</div>
  <div>Sep 26</div>
  <div>(Sat)</div>
  <div>Noon</div>
  <div>Game Center</div>
  <div>Game Info</div>
  <div>vs</div>
  <div>Iowa</div>
  <div>Ann Arbor, Mich.</div>
  <div>TV: CBS</div>
  <div>Radio:</div>
  <div>Learfield Michigan Sports Network</div>
  <div>Nov 21</div>
  <div>(Sat)</div>
  <div>3:30 PM</div>
  <div>Game Center</div>
</div>
`;

describe("mgoblue football schedule parsing", () => {
  const now = new Date("2026-09-17T12:00:00Z");

  it("parses the next game with opponent, home/away, kickoff and TV", () => {
    const candidates = extractMgoBlueFootballCandidates(fixture, "michigan-football", now);
    const [next] = candidates;

    expect(candidates).toHaveLength(1);
    expect(next).toMatchObject({
      teamKey: "michigan-football",
      state: "upcoming",
      opponent: "UTEP",
      homeAway: "home",
      scheduleSource: "mgoblue",
      broadcastSource: "mgoblue"
    });
    expect(next.broadcasts).toEqual([
      { name: "Big Ten Network", kind: "tv", market: "national" }
    ]);
    expect(next.statusText).toBe("Ann Arbor, Mich.");
    expect(new Date(next.startTime!).toISOString()).toBe("2026-09-19T19:30:00.000Z");
  });

  it("skips games that were already played and games outside the seven-day window", () => {
    const candidates = extractMgoBlueFootballCandidates(fixture, "michigan-football", now);

    expect(candidates.map((candidate) => candidate.opponent)).toEqual(["UTEP"]);
    expect(candidates.every((candidate) => candidate.state === "upcoming")).toBe(true);
  });

  it("handles away games, ranked opponents and noon kickoffs in Eastern time", () => {
    const soon = new Date("2026-09-20T12:00:00Z");
    const candidates = extractMgoBlueFootballCandidates(fixture, "michigan-football", soon);
    const [oklahoma] = candidates;

    expect(candidates.map((candidate) => candidate.opponent)).toEqual(["Oklahoma"]);
    expect(oklahoma).toMatchObject({ homeAway: "away", broadcastSource: undefined });
    expect(new Date(oklahoma!.startTime!).toISOString()).toBe("2026-09-26T16:00:00.000Z");
  });
});
