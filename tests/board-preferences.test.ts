import { describe, expect, it } from "vitest";

import {
  buildDefaultSelectedTeamKeys,
  buildDefaultTeamOrder,
  reconcileSelectedTeamKeys,
  reconcileTeamOrder,
  reorderVisibleTeamKeys
} from "@/lib/dashboard/board-preferences";

describe("board preferences", () => {
  it("keeps the default board focused on the original pinned teams", () => {
    const availableKeys = ["yankees", "mets", "knicks", "nets", "rangers", "bruins"] as const;

    expect(buildDefaultSelectedTeamKeys([...availableKeys])).toEqual([
      "yankees",
      "knicks",
      "rangers",
      "bruins"
    ]);
    expect(buildDefaultTeamOrder([...availableKeys])).toEqual([
      "yankees",
      "knicks",
      "rangers",
      "bruins",
      "mets",
      "nets"
    ]);
  });

  it("drops missing teams while preserving the remaining saved order", () => {
    expect(reconcileSelectedTeamKeys(["knicks", "nets", "knicks"], ["knicks", "rangers", "nets"])).toEqual([
      "knicks",
      "nets"
    ]);

    expect(reconcileTeamOrder(["nets", "knicks"], ["knicks", "rangers", "nets"])).toEqual([
      "nets",
      "knicks",
      "rangers"
    ]);
  });

  it("reorders only the currently visible cards when dragging", () => {
    const globalOrder = ["yankees", "mets", "knicks", "nets", "rangers"];
    const visibleOrder = ["yankees", "knicks", "rangers"];

    expect(reorderVisibleTeamKeys(globalOrder, visibleOrder, "rangers", "yankees")).toEqual([
      "rangers",
      "mets",
      "yankees",
      "nets",
      "knicks"
    ]);
  });
});
