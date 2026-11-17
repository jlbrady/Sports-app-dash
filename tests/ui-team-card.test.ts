import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { getTeamInitials, TeamCard } from "@/components/team-card";
import type { DashboardTeam, SeasonResult } from "@/lib/sports/types";

function makeTeam(overrides: Partial<DashboardTeam> = {}): DashboardTeam {
  return {
    teamKey: "yankees",
    displayName: "New York Yankees",
    league: "MLB",
    state: "upcoming",
    opponent: "Boston Red Sox",
    homeAway: "home",
    startTime: "2025-09-05T23:00:00.000Z",
    score: null,
    broadcasts: [{ name: "YES Network", kind: "tv", market: "home" }],
    sources: { score: "mlb", schedule: "mlb", broadcast: "mlb" },
    sourceStatus: "fresh",
    ...overrides
  };
}

function render(team: DashboardTeam) {
  return renderToStaticMarkup(createElement(TeamCard, { team }));
}

const lastResult: SeasonResult = {
  opponent: "Oklahoma",
  homeAway: "home",
  teamScore: 17,
  opponentScore: 10,
  outcome: "W",
  date: "2025-09-06T23:00:00.000Z"
};

describe("TeamCard", () => {
  it("derives a compact initials fallback for blocked logo CDNs", () => {
    expect(getTeamInitials("Yankees")).toBe("YA");
    expect(getTeamInitials("Michigan Football")).toBe("MF");
    expect(getTeamInitials("Michigan MBB")).toBe("MM");
    expect(getTeamInitials("   ")).toBe("—");
  });

  it("renders an unparseable start time as pending instead of throwing (bug hunt M15)", () => {
    const markup = render(makeTeam({ startTime: "7:00 PM ET" }));

    expect(markup).toContain("Schedule pending");
  });

  it("renders the base card without any season context", () => {
    const markup = render(makeTeam());

    expect(markup).toContain("YES Network");
    expect(markup).not.toContain("Season context");
  });

  it("renders ranking, record, standing and last result when the source supplies them", () => {
    const markup = render(
      makeTeam({
        league: "NCAAF",
        seasonContext: {
          record: "2-0",
          ranking: "#19",
          rankingSource: "AP Poll",
          standing: "1st in Big Ten",
          lastResult
        }
      })
    );

    expect(markup).toContain("Season context");
    expect(markup).toContain("#19 AP Poll");
    expect(markup).toContain("2-0");
    expect(markup).toContain("1st in Big Ten");
    expect(markup).toContain("W 17-10 vs Oklahoma");
  });

  it("uses the away prefix for a road result", () => {
    const markup = render(
      makeTeam({
        seasonContext: { record: "1-1", ranking: null, lastResult: { ...lastResult, homeAway: "away" } }
      })
    );

    expect(markup).toContain("W 17-10 at Oklahoma");
  });

  it("degrades field by field instead of inventing missing context", () => {
    const markup = render(
      makeTeam({ seasonContext: { record: "2-0", ranking: null, lastResult: null } })
    );

    expect(markup).toContain("Season context");
    expect(markup).toContain("2-0");
    expect(markup).not.toContain("Last result");
    expect(markup).not.toContain("vs Oklahoma");
  });

  it("hides the whole panel when nothing is known", () => {
    const markup = render(
      makeTeam({ seasonContext: { record: null, ranking: null, standing: null, lastResult: null } })
    );

    expect(markup).not.toContain("Season context");
  });

  it("still renders a live score when no broadcast is assigned", () => {
    const markup = render(
      makeTeam({
        state: "live",
        score: { team: 3, opponent: 2 },
        broadcasts: []
      })
    );

    expect(markup).toContain("Broadcast assignment pending");
    expect(markup).toContain("LIVE");
    expect(markup).not.toContain("Opponent pending");
  });

  it("describes an idle team without claiming a seven-day window", () => {
    const markup = render(makeTeam({ state: "season-complete", opponent: null }));

    expect(markup).toContain("No upcoming game");
    expect(markup).not.toContain("seven-day");
  });

  it("exposes the confidence bar to assistive tech", () => {
    const markup = render(makeTeam());

    expect(markup).toContain('aria-label="Signal confidence"');
    expect(markup).toContain('aria-valuetext="90 percent"');
  });
});
