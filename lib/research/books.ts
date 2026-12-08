/**
 * The books (venues) the research backend prices against Pinnacle: Kalshi (paper and, when
 * the owner arms it, real money) and the paper-only Novig and ProphetX. The selected book
 * travels in the URL as `?book=`; Kalshi is the default and sends no `venue` parameter, so
 * the default pages make exactly the requests they always did.
 */
export const BOOKS = ["kalshi", "novig", "prophetx", "all"] as const;
export type Book = (typeof BOOKS)[number];

export const BOOK_LABELS: Record<Book, string> = {
  kalshi: "Kalshi",
  novig: "Novig",
  prophetx: "ProphetX",
  all: "All books"
};

/** The $10 best-venue paper strategy: one position per game on the most lucrative book. */
export const BEST_STRATEGY_ID = "ssd-paper-ev-best";
/** Research (owner, 2026-12-07): best-venue entries passing one extra test. Paper only. */
export const LEAD_STRATEGY_ID = "ssd-paper-lead";
export const RESEARCH_STRATEGY_LABELS: Record<string, string> = {
  [LEAD_STRATEGY_ID]: "Pinnacle moved first",
  "ssd-paper-steam": "Pinnacle moved 2¢+ first",
  "ssd-paper-persist": "Edge held two scans",
  "ssd-paper-fresh": "Pinnacle quote ≤ 15 s old",
  "ssd-paper-late": "Last hour before start",
  "ssd-paper-early": "6 h+ before start",
  "ssd-paper-mid": "Prices 30–70¢",
  "ssd-paper-major": "Major leagues only",
  "ssd-paper-no-longshot": "No longshots (30¢+)",
  "ssd-paper-pct": "1% minimum (not 0.5¢)",
  "ssd-paper-within6h": "Commit within 6 h (best per scan)"
};

export function isResearchStrategy(id: string | null | undefined): boolean {
  return Boolean(id && id in RESEARCH_STRATEGY_LABELS);
}

export function parseBook(value: string | string[] | undefined | null): Book {
  const text = (Array.isArray(value) ? value[0] : value)?.toLowerCase();
  return (BOOKS as readonly string[]).includes(text ?? "") ? (text as Book) : "kalshi";
}

/** The API's `venue` parameter for a book: omitted for Kalshi (the backend default). */
export function venueParam(book: Book): string | undefined {
  return book === "kalshi" ? undefined : book;
}

export function bookLabel(venue: string | null | undefined): string {
  const book = parseBook(venue);
  return venue && book === "kalshi" && venue.toLowerCase() !== "kalshi" ? venue : BOOK_LABELS[book];
}

/** `href` with `?book=` set (or removed for the default). */
export function withBook(href: string, book: Book): string {
  return book === "kalshi" ? href : `${href}?book=${book}`;
}
