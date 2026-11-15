import { describe, expect, it } from "vitest";

import { REFRESH_ON_OPEN_AFTER_MS, boardNeedsRefresh } from "@/lib/sports/board-age";

describe("boardNeedsRefresh", () => {
  const now = Date.parse("2026-11-16T00:00:00Z");

  it("refreshes a served board older than a minute, or one with no usable time", () => {
    expect(boardNeedsRefresh(new Date(now - REFRESH_ON_OPEN_AFTER_MS).toISOString(), now)).toBe(false);
    expect(boardNeedsRefresh(new Date(now - REFRESH_ON_OPEN_AFTER_MS - 1).toISOString(), now)).toBe(true);
    expect(boardNeedsRefresh("not a date", now)).toBe(true);
  });
});
