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

/**
 * Dashboard payload from Next's shared data cache: served instantly and revalidated in the
 * background once a minute, so a page load never waits on six upstream sports feeds. The
 * in-memory cache above only helps within one server instance.
 */
export const getCachedDashboardPayload = unstable_cache(() => getDashboardPayload(), ["dashboard-payload"], {
  revalidate: CACHE_TTL_MS / 1000
});
