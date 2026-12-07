import { getSystemHealth, probeResearchApi } from "@/lib/research/service";
import type { ResearchResult } from "@/lib/research/service";
import type { ApiProbe, SystemHealthDto } from "@/lib/system/types";
import { buildOverview, unreachableBackendChecks, websiteChecks, type SystemOverview } from "@/lib/system/view";

export interface SystemLoad {
  overview: SystemOverview;
  system: ResearchResult<SystemHealthDto>;
  probe: ApiProbe;
}

export function buildInfo() {
  return {
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
    region: process.env.VERCEL_REGION ?? null,
    environment: process.env.VERCEL_ENV ?? null
  };
}

/**
 * Everything the System page (or the header dot) needs: the research/trading platform only.
 * The Board's sports feeds are not part of it (owner, 2026-12-02); the Board shows their
 * health itself, in its footer.
 */
export async function loadSystem(zone?: string): Promise<SystemLoad> {
  const [system, probe] = await Promise.all([getSystemHealth(), probeResearchApi()]);
  const website = websiteChecks({ probe, report: system, build: buildInfo(), now: Date.now() });
  const backend = system.data?.checks ?? unreachableBackendChecks(system.error);
  return { overview: buildOverview(backend, website, zone), system, probe };
}
