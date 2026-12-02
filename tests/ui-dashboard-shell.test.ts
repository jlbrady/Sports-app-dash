import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DashboardShell } from "@/components/dashboard-shell";
import type { DashboardPayload, DashboardTeam } from "@/lib/sports/types";

const football: DashboardTeam = {
  teamKey: "michigan-football",
  displayName: "Michigan Football",
  league: "NCAAF",
  state: "upcoming",
  opponent: "Oklahoma",
  homeAway: "home",
  startTime: "2025-09-06T23:00:00.000Z",
  score: null,
  broadcasts: [],
  seasonContext: {
    record: "2-0",
    ranking: "#19",
    rankingSource: "AP Poll",
    standing: "1st in Big Ten",
    lastResult: null
  },
  sources: { score: "espn", schedule: "espn", broadcast: "espn" },
  sourceStatus: "fresh"
};

const payload: DashboardPayload = {
  generatedAt: "2025-09-05T18:00:00.000Z",
  teams: [football],
  sourceHealth: []
};

describe("DashboardShell", () => {
  it("labels the football league and exposes the skip-link target", () => {
    const markup = renderToStaticMarkup(createElement(DashboardShell, { initialData: payload }));

    expect(markup).toContain("NCAA Football");
    expect(markup).toContain('id="main-content"');
  });

  it("renders the team tile with its season context", () => {
    const markup = renderToStaticMarkup(createElement(DashboardShell, { initialData: payload }));

    expect(markup).toContain("Teams");
    expect(markup).toContain("#19 AP Poll");
    expect(markup).toContain("1st in Big Ten");
    expect(markup).toContain("2-0");
  });

  it("gives the league filter an accessible name and the status panel a live region", () => {
    const markup = renderToStaticMarkup(createElement(DashboardShell, { initialData: payload }));

    expect(markup).toContain('aria-labelledby="board-controls-heading"');
    expect(markup).toContain('id="board-controls-heading"');
    expect(markup).toContain('aria-live="polite"');
  });

  it("shows an empty state instead of an blank grid when nothing is loaded", () => {
    const empty = renderToStaticMarkup(
      createElement(DashboardShell, { initialData: { ...payload, teams: [] } })
    );

    expect(empty).toContain("No teams on the board");
    expect(empty).toContain("Refresh");
  });
});

describe("DashboardShell layout", () => {
  it("features the next game, lists it in this week's schedule and keeps feed health as a footnote", () => {
    const markup = renderToStaticMarkup(createElement(DashboardShell, { initialData: payload }));

    expect(markup).toContain("Next up");
    expect(markup).toContain("This week");
    expect(markup).toContain("vs Oklahoma");
    expect(markup).toContain("Data feeds: all 0 working");
    expect(markup).not.toContain("Signal confidence");
  });
});

describe("DashboardShell robustness", () => {
  it("renders a payload without sourceHealth instead of crashing", () => {
    const partial = { ...payload, sourceHealth: undefined } as unknown as DashboardPayload;
    const markup = renderToStaticMarkup(createElement(DashboardShell, { initialData: partial }));
    expect(markup).toContain("Data feeds: all 0 working");
  });
});
