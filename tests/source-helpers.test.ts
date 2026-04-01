import { describe, expect, it } from "vitest";

import { inferBroadcastKind, normalizeBroadcasts } from "@/lib/sports/source-helpers";

describe("source helpers", () => {
  it("normalizes noisy broadcast labels and removes duplicates", () => {
    const broadcasts = normalizeBroadcasts([
      { name: "YES Network (10-2)", kind: "tv", market: "home" },
      { name: "yes network", kind: "tv", market: "home" },
      { name: "ESPN+", kind: "other", market: "national" }
    ]);

    expect(broadcasts).toEqual([
      { name: "YES Network", kind: "tv", market: "home" },
      { name: "ESPN+", kind: "other", market: "national" }
    ]);
  });

  it("detects common streaming-first broadcasts", () => {
    expect(inferBroadcastKind("ESPN+")).toBe("streaming");
    expect(inferBroadcastKind("Big Ten Plus")).toBe("streaming");
    expect(inferBroadcastKind("YES Network")).toBe("tv");
  });
});
