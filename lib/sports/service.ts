import { unstable_cache } from "next/cache";

import { reconcileDashboard } from "@/lib/sports/reconcile";
import { fetchEspnSnapshot } from "@/lib/sports/sources/espn";
import { fetchMgoBlueSnapshot } from "@/lib/sports/sources/mgoblue";
import { fetchMlbSnapshot } from "@/lib/sports/sources/mlb";
import { fetchNbaSnapshot } from "@/lib/sports/sources/nba";
import { fetchNcaaSnapshot } from "@/lib/sports/sources/ncaa";
import { fetchNhlSnapshot } from "@/lib/sports/sources/nhl";
import type { DashboardPayload, SourceSnapshot } from "@/lib/sports/types";

const CACHE_TTL_MS = 60_000;

type SourceName = "mlb" | "nba" | "nhl" | "mgoblue" | "ncaa" | "espn";

interface CachedSource {
  fetchedAt: number;
  snapshot: SourceSnapshot;
}

let dashboardCache: { fetchedAt: number; payload: DashboardPayload } | null = null;
// The newest board on this server instance in which no source failed. Every browser refresh
// through /api/dashboard renews it, so the home page can render a recent board at once even
// though the shared data cache's background refresh does not run reliably on Vercel.
let lastGoodBoard: DashboardPayload | null = null;
const sourceCache = new Map<SourceName, CachedSource>();

const sourceFetchers: Record<SourceName, () => Promise<SourceSnapshot>> = {
  mlb: () => fetchMlbSnapshot(),
  nba: () => fetchNbaSnapshot(),
  nhl: () => fetchNhlSnapshot(),
  mgoblue: () => fetchMgoBlueSnapshot(),
  ncaa: () => fetchNcaaSnapshot(),
  espn: () => fetchEspnSnapshot()
};

export async function getDashboardPayload(options?: { force?: boolean }) {
  const force = options?.force ?? false;
  const now = Date.now();

  if (!force && dashboardCache && now - dashboardCache.fetchedAt < CACHE_TTL_MS) {
    return dashboardCache.payload;
  }

  const snapshots = await Promise.allSettled(
    (Object.keys(sourceFetchers) as SourceName[]).map((source) => getSourceSnapshot(source, force))
  );

  const resolvedSnapshots = snapshots.map((result, index) => {
    if (result.status === "fulfilled") {
      return result.value;
    }

    const source = (Object.keys(sourceFetchers) as SourceName[])[index];
    const cached = sourceCache.get(source);

    if (cached) {
      return {
        ...cached.snapshot,
        stale: true,
        error: result.reason instanceof Error ? result.reason.message : "Source request failed"
      } satisfies SourceSnapshot;
    }

    return {
      source,
      stale: true,
      candidates: {},
      error: result.reason instanceof Error ? result.reason.message : "Source request failed"
    } satisfies SourceSnapshot;
  });

  const payload = reconcileDashboard(resolvedSnapshots);
  if (failedSources(payload).length === 0) {
    lastGoodBoard = payload;
  }
  dashboardCache = {
    fetchedAt: now,
    payload
  };

  return payload;
}

async function getSourceSnapshot(source: SourceName, force: boolean) {
  const cached = sourceCache.get(source);
  const now = Date.now();

  if (!force && cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.snapshot;
  }

  try {
    const snapshot = await sourceFetchers[source]();
    sourceCache.set(source, {
      fetchedAt: now,
      snapshot
    });
    return snapshot;
  } catch (error) {
    if (cached) {
      return {
        ...cached.snapshot,
        stale: true,
        error: error instanceof Error ? error.message : "Source request failed"
      } satisfies SourceSnapshot;
    }

    throw error;
  }
}

/** Sources whose fetch failed with no earlier snapshot to fall back on. */
export function failedSources(payload: DashboardPayload) {
  return payload.sourceHealth.filter((health) => health.status === "error").map((health) => health.source);
}

/** Oldest shared-cache board the page will show before rebuilding it in the foreground. */
export const MAX_CACHED_BOARD_AGE_MS = 2 * CACHE_TTL_MS;

/**
 * Dashboard payload from Next's shared data cache, so a page load usually skips the six
 * upstream sports feeds. The in-memory cache above only helps within one server instance.
 *
 * On Vercel the cache's background refresh has failed with every feed aborted, so it is not
 * trusted for correctness:
 * - a refresh in which any source failed outright is never stored (the throw keeps the last
 *   good board), and
 * - a cached board older than MAX_CACHED_BOARD_AGE_MS is not served; the board is rebuilt in
 *   the foreground instead, exactly as the page did before it was cached.
 */
const getHealthyCachedPayload = unstable_cache(
  async () => {
    const startedAt = Date.now();
    const payload = await getDashboardPayload();
    const failed = failedSources(payload);

    if (failed.length > 0) {
      const errors = payload.sourceHealth
        .filter((health) => health.status === "error")
        .map((health) => `${health.source}: ${health.error ?? "no data"}`);
      console.warn(`dashboard cache refresh not stored after ${Date.now() - startedAt} ms; ${errors.join("; ")}`);
      throw new Error(`Not caching dashboard payload; failed sources: ${failed.join(", ")}`);
    }

    return payload;
  },
  ["dashboard-payload-healthy"],
  { revalidate: CACHE_TTL_MS / 1000 }
);

/**
 * Oldest cached board the home page will render straight away. The page then refreshes it
 * from the API in the browser (see `boardNeedsRefresh`), so a visitor sees a labelled board
 * at once instead of waiting 5-9 s for six upstream feeds.
 */
export const MAX_PAGE_BOARD_AGE_MS = 15 * 60_000;

export function isFreshEnough(payload: DashboardPayload, now = Date.now(), maxAgeMs = MAX_CACHED_BOARD_AGE_MS) {
  const generatedAt = Date.parse(payload.generatedAt);
  return Number.isFinite(generatedAt) && now - generatedAt <= maxAgeMs;
}

/** The more recent of two boards (either may be missing). */
export function newerBoard(left: DashboardPayload | null, right: DashboardPayload | null) {
  if (!left || !right) {
    return left ?? right;
  }
  return Date.parse(right.generatedAt) > Date.parse(left.generatedAt) ? right : left;
}

async function getCachedBoardNoOlderThan(maxAgeMs: number) {
  let shared: DashboardPayload | null = null;
  try {
    shared = await getHealthyCachedPayload();
  } catch {
    // No good board in the shared cache yet.
  }

  const best = newerBoard(shared, lastGoodBoard);
  if (best && isFreshEnough(best, Date.now(), maxAgeMs)) {
    return best;
  }

  return getDashboardPayload();
}

/** For `/api/dashboard`: a board at most two minutes old, rebuilt here if needed. */
export function getCachedDashboardPayload() {
  return getCachedBoardNoOlderThan(MAX_CACHED_BOARD_AGE_MS);
}

/** For the home page's first render: any good board up to 15 minutes old, served at once. */
export function getPageDashboardPayload() {
  return getCachedBoardNoOlderThan(MAX_PAGE_BOARD_AGE_MS);
}
