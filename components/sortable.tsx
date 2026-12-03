"use client";

import { TableCell, TableSortLabel, type TableCellProps } from "@mui/material";
import { useMemo, useState, type ReactNode } from "react";

import { nextSort, sortRows, type SortState, type SortValue } from "@/lib/ui/sort";

export type { SortState };

/**
 * Click-to-sort for a table: rows start in ``initial``'s order (tables with a time column open
 * newest first), or the server's order without one. Clicking a header sorts by it; each click
 * on the same header flips the direction, a third returns to the server's order. Numbers and
 * dates start descending (largest/newest first), text ascending.
 */
export function useTableSort<T>(
  rows: readonly T[],
  accessors: Record<string, (row: T) => SortValue>,
  initial?: SortState
) {
  const [sort, setSort] = useState<SortState>(initial ?? { key: null, direction: "asc" });

  const sorted = useMemo(() => {
    const accessor = sort.key ? accessors[sort.key] : undefined;
    return accessor ? sortRows(rows, accessor, sort.direction) : [...rows];
    // accessors are defined inline per render; the sort key and rows decide the result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);

  function onSort(key: string) {
    const sample = rows.map((row) => accessors[key]?.(row)).find((v) => v !== null && v !== undefined);
    setSort((current) => nextSort(current, key, sample));
  }

  return { rows: sorted, sort, onSort };
}

/** A header cell that sorts its column; announces the state to screen readers (aria-sort). */
export function SortableHeader({
  id,
  children,
  sort,
  onSort,
  ...cell
}: { id: string; children: ReactNode; sort: SortState; onSort: (key: string) => void } & TableCellProps) {
  const active = sort.key === id;
  return (
    <TableCell
      {...cell}
      aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}
      sortDirection={active ? sort.direction : false}
    >
      <TableSortLabel
        active={active}
        direction={active ? sort.direction : "asc"}
        onClick={() => onSort(id)}
        sx={{ whiteSpace: "nowrap" }}
      >
        {children}
      </TableSortLabel>
    </TableCell>
  );
}
