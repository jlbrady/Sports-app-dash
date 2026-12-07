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
/** Research (owner, 2026-12-07): best-venue entries only when Pinnacle moved first. Paper only. */
export const LEAD_STRATEGY_ID = "ssd-paper-lead";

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
