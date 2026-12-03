import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Table, TableHead, TableRow } from "@mui/material";
import { describe, expect, it } from "vitest";

import { SortableHeader, useTableSort, type SortState } from "@/components/sortable";
import { compareSortValues, normalizeSortValue, sortRows } from "@/lib/ui/sort";

describe("table sort values", () => {
  it("reads numbers out of display labels", () => {
    expect(normalizeSortValue("52.0¢")).toBe(52);
    expect(normalizeSortValue("+4.5%")).toBe(4.5);
    expect(normalizeSortValue("−$1.23")).toBe(-1.23);
    expect(normalizeSortValue("-$1,250.50")).toBe(-1250.5);
    expect(normalizeSortValue("$10.00")).toBe(10);
    expect(normalizeSortValue("1,250")).toBe(1250);
  });

  it("reads durations in seconds", () => {
    expect(normalizeSortValue("45s")).toBe(45);
    expect(normalizeSortValue("3m 10s")).toBe(190);
    expect(normalizeSortValue("2h 5m")).toBe(7500);
    expect(normalizeSortValue("1d 4h")).toBe(100_800);
  });

  it("treats placeholders as empty and text case-insensitively", () => {
    for (const empty of [null, undefined, "", "—", "n/a"]) {
      expect(normalizeSortValue(empty)).toBeNull();
    }
    expect(normalizeSortValue("Main line")).toBe("main line");
    expect(normalizeSortValue(true)).toBe(1);
  });

  it("keeps empty values last in both directions", () => {
    expect(compareSortValues(null, 1, "asc")).toBeGreaterThan(0);
    expect(compareSortValues(null, 1, "desc")).toBeGreaterThan(0);
    expect(compareSortValues("—", "x", "desc")).toBeGreaterThan(0);
  });

  it("sorts numerically, not lexically, and stably", () => {
    const rows = [
      { id: "a", v: "10.0¢" },
      { id: "b", v: "9.5¢" },
      { id: "c", v: "—" },
      { id: "d", v: "9.5¢" },
      { id: "e", v: "−2.0¢" }
    ];
    expect(sortRows(rows, (r) => r.v, "asc").map((r) => r.id)).toEqual(["e", "b", "d", "a", "c"]);
    expect(sortRows(rows, (r) => r.v, "desc").map((r) => r.id)).toEqual(["a", "b", "d", "e", "c"]);
    expect(sortRows(["Team 10", "Team 9"], (r) => r, "asc")).toEqual(["Team 9", "Team 10"]);
  });
});

describe("SortableHeader", () => {
  it("announces the active column and direction", () => {
    const markup = renderToStaticMarkup(
      createElement(Table, null,
        createElement(TableHead, null,
          createElement(TableRow, null,
            createElement(SortableHeader, { id: "ev", sort: { key: "ev", direction: "desc" }, onSort: () => undefined }, "EV"),
            createElement(SortableHeader, { id: "fee", sort: { key: "ev", direction: "desc" }, onSort: () => undefined }, "Fee")
          )
        )
      )
    );
    expect(markup).toContain('aria-sort="descending"');
    expect(markup.match(/aria-sort=/g)?.length).toBe(1);
    expect(markup).toContain("MuiTableSortLabel");
  });
});

describe("header click cycle", () => {
  it("sorts numbers newest/largest first, text A→Z, flips, then restores the server order", async () => {
    const { nextSort } = await import("@/lib/ui/sort");
    const start = { key: null, direction: "asc" as const };
    const first = nextSort(start, "ev", "+0.40¢");
    expect(first).toEqual({ key: "ev", direction: "desc" });
    const second = nextSort(first, "ev", "+0.40¢");
    expect(second).toEqual({ key: "ev", direction: "asc", flipped: true });
    expect(nextSort(second, "ev", "+0.40¢")).toEqual({ key: null, direction: "asc" });
    expect(nextSort(second, "event", "Knicks at Bucks")).toEqual({ key: "event", direction: "asc" });
  });
});

describe("review fixes: edges, ages and status words", () => {
  it("sorts edge points by signed value and ages by duration", async () => {
    const { normalizeSortValue, sortRows } = await import("@/lib/ui/sort");
    expect(normalizeSortValue("-5.0 pts")).toBe(-5);
    expect(normalizeSortValue("+3.4 pts")).toBe(3.4);
    expect(sortRows(["-1.0 pts", "+3.4 pts", "-5.0 pts"], (v) => v, "asc")).toEqual([
      "-5.0 pts",
      "-1.0 pts",
      "+3.4 pts"
    ]);
    expect(normalizeSortValue("12s old")).toBe(12);
    expect(normalizeSortValue("1.5m old")).toBe(90);
    expect(normalizeSortValue("2.0h old")).toBe(7200);
  });

  it("sorts real status words as text, not as blanks", async () => {
    const { normalizeSortValue } = await import("@/lib/ui/sort");
    expect(normalizeSortValue("Pending")).toBe("pending");
    expect(normalizeSortValue("unknown")).toBe("unknown");
    expect(normalizeSortValue("—")).toBeNull();
  });
});

describe("default order", () => {
  type Row = { name: string; opened: string | null };
  const server: Row[] = [
    { name: "middle", opened: "2026-12-03T12:00:00Z" },
    { name: "never", opened: null },
    { name: "newest", opened: "2026-12-03T18:00:00Z" },
    { name: "oldest", opened: "2026-12-03T06:00:00Z" }
  ];

  function Names({ initial }: { initial?: SortState }) {
    const { rows } = useTableSort(
      server,
      { opened: (r) => (r.opened ? Date.parse(r.opened) : null) },
      initial
    );
    return createElement("ol", null, ...rows.map((r) => createElement("li", { key: r.name }, r.name)));
  }

  const names = (initial?: SortState) =>
    [...renderToStaticMarkup(createElement(Names, { initial })).matchAll(/<li>(\w+)<\/li>/g)].map((m) => m[1]);

  it("opens newest first when the table asks for it, undated rows last", () => {
    expect(names({ key: "opened", direction: "desc" })).toEqual(["newest", "middle", "oldest", "never"]);
  });

  it("keeps the server's order without a default", () => {
    expect(names()).toEqual(["middle", "never", "newest", "oldest"]);
  });
});
