import type { HealthDto, ResearchDataSource } from "@/lib/research/types";

/**
 * Freshness of what a research page shows, judged by the oldest source on it.
 *
 * A source can be old in three ways, and the page must say so in each: the request failed
 * and the last good copy is shown (`stale`); the request "succeeded" but was answered from a
 * cache entry that stopped revalidating (2026-11-18: the board showed 25-hour-old rows while
 * its badge said "Live"); or the backend answers but its own data stopped advancing.
 */

/** Older than this, a source is "Delayed". Pages refresh every 30 s and the API's cache is 15 s. */
export const FRESH_LIMIT_MS = 120_000;

/** What one panel's data is and how old it is: built from a `ResearchResult`. */
export interface SourceStatus {
  /** Lower-case noun for notices: "opportunities", "closing-line evidence". */
  label: string;
  source: ResearchDataSource;
  /** When the API produced the data shown; null if nothing was ever loaded. */
  fetchedAt: string | null;
  /** Technical reason the latest request failed, if it did. */
  error: string | null;
}

export function sourceStatus(
  label: string,
  result: { source: ResearchDataSource; fetchedAt: string | null; error: string | null }
): SourceStatus {
  return { label, source: result.source, fetchedAt: result.fetchedAt, error: result.error };
}

export type PageState = "live" | "delayed" | "offline";

export function ageMs(iso: string | null | undefined, now: number): number | null {
  if (!iso) return null;
  const at = Date.parse(iso);
  return Number.isFinite(at) ? Math.max(0, now - at) : null;
}

/** "45s", "12m", "25h 43m". */
export function formatAge(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

/** "just now" under 10 s, else "25h 43m ago". */
export function formatAgo(ms: number | null): string | null {
  if (ms === null) return null;
  return ms < 10_000 ? "just now" : `${formatAge(ms)} ago`;
}

export function isDelayed(status: SourceStatus, now: number): boolean {
  if (status.source !== "python-api") return true;
  const age = ageMs(status.fetchedAt, now);
  return age === null || age > FRESH_LIMIT_MS;
}

/** Plain-language reason; the technical text stays in the details. */
export function friendlyError(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (/abort|timed? ?out|timeout|\b504\b/i.test(raw)) return "The research server is slow to respond";
  if (/fetch failed|ECONN|ENOTFOUND|EAI_AGAIN|network|socket|getaddrinfo/i.test(raw)) {
    return "Can't reach the research server";
  }
  if (/no new observation|runner is stale|not advancing/i.test(raw)) return "Market data isn't updating";
  if (/\b(500|502|503)\b/.test(raw)) return "The research server returned an error";
  if (/cached copy/i.test(raw)) return "The research server is slow to respond";
  return "The research server didn't answer";
}

export interface SourceDetail {
  label: string;
  /** "25h 43m old", or "never loaded". */
  age: string;
  delayed: boolean;
  /** Plain-language note when delayed or failed. */
  note: string | null;
  /** Technical text, for the expandable details only. */
  technical: string | null;
}

export interface PageFreshness {
  state: PageState;
  /** The oldest source's production time, which "Updated" reports. */
  oldestAt: string | null;
  oldestAgeMs: number | null;
  details: SourceDetail[];
  /** Backend-reported reasons its data is not current. */
  degradedReasons: string[];
  /** One plain-language headline for the pill's subtitle. */
  headline: string | null;
}

export function pageFreshness(
  sources: SourceStatus[],
  health: HealthDto | null | undefined,
  now: number
): PageFreshness {
  const details = sources.map((status): SourceDetail => {
    const age = ageMs(status.fetchedAt, now);
    const delayed = isDelayed(status, now);
    const note =
      status.source === "unavailable"
        ? friendlyError(status.error)
        : status.source === "stale"
          ? `Refresh failed: ${friendlyError(status.error)}`
          : delayed
            ? "The server answered with an old copy"
            : null;
    return {
      label: status.label,
      age: age === null ? "never loaded" : `${formatAge(age)} old`,
      delayed,
      note,
      technical: status.error
    };
  });
  const ages = sources
    .map((status) => ({ at: status.fetchedAt, age: ageMs(status.fetchedAt, now) }))
    .filter((entry): entry is { at: string; age: number } => entry.age !== null);
  const oldest = ages.reduce<{ at: string; age: number } | null>(
    (worst, entry) => (worst === null || entry.age > worst.age ? entry : worst),
    null
  );
  const degradedReasons = health?.status === "degraded" ? (health.degraded_reasons ?? []) : [];
  const degraded = health?.status === "degraded";
  const offline = sources.length > 0 && sources.every((status) => status.source === "unavailable");
  const delayed = degraded || details.some((detail) => detail.delayed);
  const state: PageState = offline ? "offline" : delayed ? "delayed" : "live";

  let headline: string | null = null;
  if (state === "offline") {
    headline = friendlyError(sources.find((status) => status.error)?.error) ?? "Can't reach the research server";
  } else if (state === "delayed") {
    headline =
      oldest && oldest.age > FRESH_LIMIT_MS
        ? `Showing data from ${formatAge(oldest.age)} ago`
        : degraded
          ? "Market data isn't updating"
          : "Some data could not be refreshed";
  }

  return {
    state,
    oldestAt: oldest?.at ?? null,
    oldestAgeMs: oldest?.age ?? null,
    details,
    degradedReasons,
    headline
  };
}
