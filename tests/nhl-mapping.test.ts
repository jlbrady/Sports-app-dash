import { describe, expect, it } from "vitest";

import { mapNhlState } from "@/lib/sports/sources/nhl";

describe("NHL game-state mapping", () => {
  it("maps in-progress states to live", () => {
    expect(mapNhlState("LIVE")).toBe("live");
    expect(mapNhlState("CRIT")).toBe("live");
  });

  it("maps OFF to final so completed games cannot remain live indefinitely", () => {
    expect(mapNhlState("OFF")).toBe("final");
  });

  it("maps scheduled states to upcoming and ignores unknown states", () => {
    expect(mapNhlState("FUT")).toBe("upcoming");
    expect(mapNhlState("PRE")).toBe("upcoming");
    expect(mapNhlState("UNKNOWN")).toBeNull();
  });
});
