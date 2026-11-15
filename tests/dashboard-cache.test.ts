import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ unstable_cache: (fn: () => unknown) => fn }));

import { failedSources } from "@/lib/sports/service";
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
