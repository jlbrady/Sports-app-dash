import type { SourceCandidate, SourceSnapshot } from "@/lib/sports/types";

export function makeCandidate(
  overrides: Partial<SourceCandidate> & Pick<SourceCandidate, "teamKey" | "state">
): SourceCandidate {
  return {
    teamKey: overrides.teamKey,
    state: overrides.state,
    opponent: overrides.opponent ?? null,
    homeAway: overrides.homeAway ?? null,
    startTime: overrides.startTime ?? null,
    score: overrides.score ?? null,
    broadcasts: overrides.broadcasts ?? [],
    context: overrides.context,
    scoreSource: overrides.scoreSource,
    scheduleSource: overrides.scheduleSource,
    broadcastSource: overrides.broadcastSource,
    statusText: overrides.statusText,
    gameUrl: overrides.gameUrl
  };
}

export function makeSnapshot(
  source: string,
  candidates: Partial<Record<SourceCandidate["teamKey"], SourceCandidate | null | undefined>>,
  options?: Partial<Pick<SourceSnapshot, "stale" | "error">>
): SourceSnapshot {
  const normalizedCandidates: SourceSnapshot["candidates"] = {};

  for (const [teamKey, candidate] of Object.entries(candidates) as Array<
    [SourceCandidate["teamKey"], SourceCandidate | null | undefined]
  >) {
    if (candidate) {
      normalizedCandidates[teamKey] = candidate;
    }
  }

  return {
    source,
    stale: options?.stale ?? false,
    error: options?.error,
    candidates: normalizedCandidates
  };
}
