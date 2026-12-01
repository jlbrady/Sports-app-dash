import { getSystemHealth, probeResearchApi } from "@/lib/research/service";
import { getPageDashboardPayload } from "@/lib/sports/service";
import type { ResearchResult } from "@/lib/research/service";
import type { ApiProbe, SystemHealthDto } from "@/lib/system/types";
import {
  buildOverview,
  unreachableBackendChecks,
  websiteChecks,
  type BoardHealthInput,
  type SystemOverview
} from "@/lib/system/view";

/** The Board check reads the cached board; it never waits long on a cold rebuild of six feeds. */
const BOARD_WAIT_MS = 6_000;

export interface SystemLoad {
  overview: SystemOverview;
  system: ResearchResult<SystemHealthDto>;
  probe: ApiProbe;
  board: BoardHealthInput | null;
}

async function boardHealth(): Promise<BoardHealthInput> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const payload = await Promise.race([
      getPageDashboardPayload(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no cached board within ${BOARD_WAIT_MS / 1000} s`)), BOARD_WAIT_MS);
      })
    ]);
    return { sources: payload.sourceHealth, generatedAt: payload.generatedAt, error: null };
  } catch (error) {
    return { sources: null, generatedAt: null, error: error instanceof Error ? error.message : "board unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

export function buildInfo() {
  return {
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
    region: process.env.VERCEL_REGION ?? null,
    environment: process.env.VERCEL_ENV ?? null
  };
}

/**
 * Everything the System page (or the header dot) needs. `includeBoard` adds the Board's sports
 * feeds, which may cost a cached-board read; the header skips it.
 */
export async function loadSystem({ includeBoard }: { includeBoard: boolean }): Promise<SystemLoad> {
  const [system, probe, board] = await Promise.all([
    getSystemHealth(),
    probeResearchApi(),
    includeBoard ? boardHealth() : Promise.resolve(null)
  ]);
  const website = websiteChecks({
    probe,
    report: system,
    board: board ?? { sources: [], generatedAt: null, error: null },
    build: buildInfo(),
    now: Date.now()
  }).filter((c) => includeBoard || c.id !== "website_board");
  const backend = system.data?.checks ?? unreachableBackendChecks(system.error);
  return { overview: buildOverview(backend, website), system, probe, board };
}
