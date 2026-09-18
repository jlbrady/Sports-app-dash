import { describe, expect, it } from "vitest";

import { toIsoFromLocalText } from "@/lib/sports/fetch-utils";

/**
 * Reads a UTC instant back as wall-clock time in an IANA zone. Lets the timezone tests
 * assert what a user would actually see on the clock instead of restating the arithmetic
 * the implementation already performs.
 */
function wallClockIn(timeZone: string, iso: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date(iso));

  const read = (type: "year" | "month" | "day" | "hour" | "minute") =>
    parts.find((part) => part.type === type)?.value;

  return `${read("year")}-${read("month")}-${read("day")} ${read("hour")}:${read("minute")}`;
}

describe("toIsoFromLocalText", () => {
  it("resolves summer Eastern times at UTC-4 (EDT)", () => {
    expect(toIsoFromLocalText("Sep 5, 2025 7:00 PM ET")).toBe("2025-09-05T23:00:00.000Z");
  });

  it("resolves winter Eastern times at UTC-5 (EST)", () => {
    expect(toIsoFromLocalText("Jan 4, 2025 7:00 PM ET")).toBe("2025-01-05T00:00:00.000Z");
  });

  it("resolves the other zones across the DST boundary", () => {
    expect(toIsoFromLocalText("Jul 4, 2025 7:00 PM CT")).toBe("2025-07-05T00:00:00.000Z");
    expect(toIsoFromLocalText("Jan 4, 2025 7:00 PM CT")).toBe("2025-01-05T01:00:00.000Z");
    expect(toIsoFromLocalText("Jan 4, 2025 7:00 PM MT")).toBe("2025-01-05T02:00:00.000Z");
    expect(toIsoFromLocalText("Jan 4, 2025 7:00 PM PT")).toBe("2025-01-05T03:00:00.000Z");
  });

  it("keeps full month names and noon/midnight unambiguous", () => {
    expect(toIsoFromLocalText("September 5, 2025 12:00 PM ET")).toBe("2025-09-05T16:00:00.000Z");
    expect(toIsoFromLocalText("Sep 5, 2025 12:00 AM ET")).toBe("2025-09-05T04:00:00.000Z");
  });

  it("uses the fallback zone only when the text carries no zone suffix", () => {
    expect(toIsoFromLocalText("Sep 5, 2025 7:00 PM", "CT")).toBe("2025-09-06T00:00:00.000Z");
    expect(toIsoFromLocalText("Sep 5, 2025 7:00 PM", "ET")).toBe("2025-09-05T23:00:00.000Z");
    // An explicit suffix always wins over the fallback.
    expect(toIsoFromLocalText("Sep 5, 2025 7:00 PM CT", "ET")).toBe("2025-09-06T00:00:00.000Z");
  });

  it("round-trips through the zone's own wall clock", () => {
    const winter = toIsoFromLocalText("Jan 4, 2025 7:00 PM ET");
    const summer = toIsoFromLocalText("Jul 4, 2025 7:00 PM ET");

    expect(winter).not.toBeNull();
    expect(summer).not.toBeNull();
    expect(wallClockIn("America/New_York", winter as string)).toBe("2025-01-04 19:00");
    expect(wallClockIn("America/New_York", summer as string)).toBe("2025-07-04 19:00");
  });

  it("handles the DST transitions instead of drifting an hour", () => {
    // Ambiguous 1:30 AM on fall-back resolves to the first (still EDT) occurrence.
    expect(toIsoFromLocalText("Nov 2, 2025 1:30 AM ET")).toBe("2025-11-02T05:30:00.000Z");
    // 3:30 AM on spring-forward is unambiguous EDT.
    expect(toIsoFromLocalText("Mar 9, 2025 3:30 AM ET")).toBe("2025-03-09T07:30:00.000Z");
  });

  it("returns null for anything it cannot read as a date-time", () => {
    expect(toIsoFromLocalText("not a date")).toBeNull();
    expect(toIsoFromLocalText("TBD")).toBeNull();
    expect(toIsoFromLocalText("")).toBeNull();
    expect(toIsoFromLocalText("7:00 PM ET")).toBeNull();
    expect(toIsoFromLocalText("Sep 2025 7:00 PM ET")).toBeNull();
  });
});
