import type { TrackedTeam } from "@/config/tracked-teams";
import { normalizeName, stripRecordNoise, uniqueBroadcasts } from "@/lib/sports/text-utils";
import type { BroadcastInfo, BroadcastMarket, CandidateState, SourceCandidate } from "@/lib/sports/types";

export function matchTeamAlias(team: TrackedTeam, candidateName: string | null | undefined) {
  const normalized = normalizeName(candidateName);

  return team.aliases.some((alias) => normalized === normalizeName(alias));
}

export function inferBroadcastKind(name: string) {
  const normalized = normalizeName(name);

  if (
    normalized.includes("espn+") ||
    normalized.includes("peacock") ||
    normalized.includes("max") ||
    normalized.includes("amazon") ||
    normalized.includes("prime") ||
    normalized.includes("paramount+") ||
    normalized.includes("league pass") ||
    normalized.includes("b1g+") ||
    normalized.includes("big ten plus") ||
    normalized.includes("truetv") ||
    normalized.endsWith("+") ||
    normalized.includes(".tv")
  ) {
    return "streaming" as const;
  }

  return "tv" as const;
}

export function marketFromToken(token: string | null | undefined): BroadcastMarket {
  switch ((token ?? "").toUpperCase()) {
    case "H":
    case "HOME":
      return "home";
    case "A":
    case "AWAY":
      return "away";
    default:
      return "national";
  }
}

export function normalizeBroadcasts(broadcasts: BroadcastInfo[]) {
  return uniqueBroadcasts(
    broadcasts.filter((broadcast) => broadcast.name).map((broadcast) => ({
      ...broadcast,
      name: stripRecordNoise(broadcast.name) ?? broadcast.name
    }))
  );
}

export function chooseLiveOrNext(candidates: SourceCandidate[], now = new Date()) {
  const live = candidates
    .filter((candidate) => candidate.state === "live")
    .sort(compareCandidates)[0];

  if (live) {
    return live;
  }

  return candidates
    .filter((candidate) => candidate.state === "upcoming")
    .sort((left, right) => {
      const leftDiff = Math.abs(new Date(left.startTime ?? now.toISOString()).getTime() - now.getTime());
      const rightDiff = Math.abs(new Date(right.startTime ?? now.toISOString()).getTime() - now.getTime());

      return leftDiff - rightDiff;
    })[0];
}

export function compareCandidates(left: SourceCandidate, right: SourceCandidate) {
  const stateOrder: Record<CandidateState, number> = {
    live: 0,
    upcoming: 1,
    final: 2
  };

  const stateDelta = stateOrder[left.state] - stateOrder[right.state];

  if (stateDelta !== 0) {
    return stateDelta;
  }

  const leftTime = left.startTime ? new Date(left.startTime).getTime() : Number.MAX_SAFE_INTEGER;
  const rightTime = right.startTime ? new Date(right.startTime).getTime() : Number.MAX_SAFE_INTEGER;

  return leftTime - rightTime;
}
