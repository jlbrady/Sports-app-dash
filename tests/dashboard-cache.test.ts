import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ unstable_cache: (fn: () => unknown) => fn }));

import { MAX_CACHED_BOARD_AGE_MS, MAX_PAGE_BOARD_AGE_MS, failedSources, isFreshEnough, newerBoard } from "@/lib/sports/service";
import type { DashboardPayload } from "@/lib/sports/types";

const health = (source: string, status: string) =>
  ({ source, status, stale: status !== "ok", parsedCount: 0, candidateCount: 0 }) as never;

describe("failedSources", () => {
  it("lists only sources that failed with nothing to fall back on", () => {
    const payload = {
      generatedAt: "2026-11-15T06:39:04.625Z",
      teams: [],
      sourceHealth: [health("espn", "error"), health("nba", "degraded"), health("nhl", "ok")]
    } as unknown as DashboardPayload;

    expect(failedSources(payload)).toEqual(["espn"]);
    expect(failedSources({ ...payload, sourceHealth: [health("nhl", "ok")] })).toEqual([]);
  });
});

describe("isFreshEnough", () => {
  const board = (generatedAt: string) => ({ generatedAt, teams: [], sourceHealth: [] }) as unknown as DashboardPayload;
  const now = Date.parse("2026-11-15T07:00:00Z");

  it("serves a cached board up to the age limit and rebuilds anything older", () => {
    expect(isFreshEnough(board(new Date(now - MAX_CACHED_BOARD_AGE_MS).toISOString()), now)).toBe(true);
    expect(isFreshEnough(board(new Date(now - MAX_CACHED_BOARD_AGE_MS - 1).toISOString()), now)).toBe(false);
    expect(isFreshEnough(board("not a date"), now)).toBe(false);
  });
});

describe("page board age", () => {
  it("lets the page serve an older board than the API", () => {
    const now = Date.parse("2026-11-15T07:00:00Z");
    const board = { generatedAt: new Date(now - 10 * 60_000).toISOString(), teams: [], sourceHealth: [] } as unknown as DashboardPayload;
    expect(isFreshEnough(board, now)).toBe(false);
    expect(isFreshEnough(board, now, MAX_PAGE_BOARD_AGE_MS)).toBe(true);
    expect(MAX_PAGE_BOARD_AGE_MS).toBeGreaterThan(MAX_CACHED_BOARD_AGE_MS);
  });
});

describe("newerBoard", () => {
  const board = (generatedAt: string) => ({ generatedAt, teams: [], sourceHealth: [] }) as unknown as DashboardPayload;

  it("prefers the more recent board and tolerates a missing one", () => {
    const old = board("2026-11-15T07:00:00Z");
    const recent = board("2026-11-15T07:05:00Z");
    expect(newerBoard(old, recent)).toBe(recent);
    expect(newerBoard(recent, old)).toBe(recent);
    expect(newerBoard(null, old)).toBe(old);
    expect(newerBoard(null, null)).toBeNull();
  });
});
