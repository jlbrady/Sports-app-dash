/**
 * Table sorting (pure). A column's sort value is a number, a string, or empty. Display labels
 * such as "52.0¢", "−$1.23", "+4.5%" or "1,250" sort by their number; empty values ("—", "n/a",
 * null) always sort last, whichever the direction.
 */
export type SortValue = string | number | boolean | null | undefined;
export type SortDirection = "asc" | "desc";

// Placeholders only: real words such as "Pending" or "unknown" sort as text.
const EMPTY = new Set(["", "—", "–", "-", "n/a"]);
const NUMERIC = /^[+\-−]?\s*[$€£]?\s*[+\-−]?\s*\d[\d,]*(\.\d+)?\s*(¢|%|c|ms|s|x|bp|pts?|points?)?$/i;

// Durations as shown in the tables: "45s", "3m 10s", "2h 5m", "1d 4h".
const DURATION = /^(?:(\d+(?:\.\d+)?)\s*d)?\s*(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in)?)?\s*(?:(\d+(?:\.\d+)?)\s*s)?$/i;

function durationSeconds(text: string): number | null {
  const match = DURATION.exec(text);
  if (!match || !match.slice(1).some(Boolean)) {
    return null;
  }
  const [d, h, m, s] = match.slice(1).map((part) => Number(part ?? 0));
  return d * 86_400 + h * 3_600 + m * 60 + s;
}

export function normalizeSortValue(value: SortValue): number | string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  // "12s old", "3m ago": the age itself.
  const text = value.trim().replace(/\s+(old|ago)$/i, "");
  if (EMPTY.has(text.toLowerCase())) {
    return null;
  }
  const seconds = durationSeconds(text);
  if (seconds !== null) {
    return seconds;
  }
  if (NUMERIC.test(text)) {
    const negative = /^[\-−]|[$€£]\s*[\-−]/.test(text);
    const number = Number(text.replace(/[^\d.]/g, ""));
    if (Number.isFinite(number)) {
      return negative ? -number : number;
    }
  }
  return text.toLowerCase();
}

export function compareSortValues(a: SortValue, b: SortValue, direction: SortDirection): number {
  const left = normalizeSortValue(a);
  const right = normalizeSortValue(b);
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? 1 : -1; // empties last in both directions
  }
  const sign = direction === "asc" ? 1 : -1;
  if (typeof left === "number" && typeof right === "number") {
    return sign * (left - right);
  }
  if (typeof left === "number") {
    return -1; // numbers before text in both directions
  }
  if (typeof right === "number") {
    return 1;
  }
  return sign * left.localeCompare(right, "en", { numeric: true });
}

/** A stable sort: rows with equal values keep their original (server) order. */
export function sortRows<T>(rows: readonly T[], value: (row: T) => SortValue, direction: SortDirection): T[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => compareSortValues(value(a.row), value(b.row), direction) || a.index - b.index)
    .map(({ row }) => row);
}

export interface SortState {
  key: string | null;
  direction: SortDirection;
  /** The column was clicked twice: the next click restores the server's order. */
  flipped?: boolean;
}

/**
 * The click cycle of a header: first click sorts (numbers and dates largest/newest first, text
 * A→Z), the second flips the direction, the third restores the server's order.
 */
export function nextSort(current: SortState, key: string, sample: SortValue): SortState {
  if (current.key !== key) {
    const numeric = typeof normalizeSortValue(sample) === "number";
    return { key, direction: numeric ? "desc" : "asc" };
  }
  return current.flipped
    ? { key: null, direction: "asc" }
    : { key, direction: current.direction === "asc" ? "desc" : "asc", flipped: true };
}
