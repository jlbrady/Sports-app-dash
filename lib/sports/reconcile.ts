import manualOverrides from "@/data/manual-overrides.json";

import { trackedTeamMap, trackedTeams } from "@/config/tracked-teams";
import { normalizeName, uniqueBroadcasts } from "@/lib/sports/text-utils";
import type {
  BroadcastInfo,
  BroadcastSource,
  DashboardPayload,
  DashboardState,
  DashboardTeam,
  ManualBroadcastOverride,
  ScheduleSource,
  SourceHealth,
  ScoreSource,
  SourceCandidate,
  SourceSnapshot,
  TeamKey
} from "@/lib/sports/types";

const STATE_PRIORITY = {
  live: 0,
  upcoming: 1,
  final: 2
} as const;

const SCORE_PRIORITY: Record<ScoreSource, number> = {
  mlb: 0,
  nhl: 0,
  nba: 0,
  ncaa: 0,
  espn: 1
};

const SCHEDULE_PRIORITY: Record<ScheduleSource, number> = {
  mlb: 0,
  nhl: 0,
  nba: 0,
  mgoblue: 0,
  espn: 1
};

const BROADCAST_PRIORITY: Record<BroadcastSource, number> = {
  manual: 0,
  mlb: 1,
  nhl: 1,
  nba: 1,
  mgoblue: 1,
  espn: 2
};

export function reconcileDashboard(
  snapshots: SourceSnapshot[],
  generatedAt = new Date().toISOString()
): DashboardPayload {
  const teams = trackedTeams.map((team) => reconcileTeam(team.teamKey, snapshots));

  return {
    generatedAt,
    teams,
    sourceHealth: buildSourceHealth(snapshots)
  };
}

function buildSourceHealth(snapshots: SourceSnapshot[]): SourceHealth[] {
  return snapshots
    .map((snapshot) => {
      const candidateCount = Object.values(snapshot.candidates).filter(Boolean).length;
      const parsedCount = snapshot.parsedCount ?? candidateCount;
      const status =
        snapshot.stale && candidateCount === 0
          ? "error"
          : snapshot.stale || snapshot.error || parsedCount === 0
            ? "degraded"
            : "ok";

      return {
        source: snapshot.source,
        status,
        stale: snapshot.stale,
        parsedCount,
        candidateCount,
        ...(snapshot.error ? { error: snapshot.error } : {})
      } satisfies SourceHealth;
    })
    .sort((left, right) => left.source.localeCompare(right.source));
}

function reconcileTeam(teamKey: TeamKey, snapshots: SourceSnapshot[]): DashboardTeam {
  const team = trackedTeamMap.get(teamKey);

  if (!team) {
    throw new Error(`Unknown team: ${teamKey}`);
  }

  const candidates = snapshots
    .map((snapshot) => snapshot.candidates[teamKey])
    .filter((candidate): candidate is SourceCandidate => Boolean(candidate));

  const baseCandidate = pickBaseCandidate(candidates);
  const scoreCandidate = pickScoreCandidate(candidates, baseCandidate);
  const scheduleCandidate = pickScheduleCandidate(candidates, baseCandidate);
  const broadcastChoice = pickBroadcasts(candidates, baseCandidate, teamKey);
  const seasonContext =
    pickSeasonContext(candidates, baseCandidate) ??
    snapshots.map((snapshot) => snapshot.contexts?.[teamKey]).find(Boolean) ??
    null;
  const stale = isTeamStale(teamKey, snapshots, scoreCandidate, scheduleCandidate, broadcastChoice.source);

  if (!baseCandidate) {
    const failed = hasRelevantFailure(team.league, snapshots);

    return {
      teamKey,
      displayName: team.displayName,
      league: team.league,
      state: failed ? "source-error" : "season-complete",
      opponent: null,
      homeAway: null,
      startTime: null,
      score: null,
      broadcasts: [],
      seasonContext,
      sources: team.defaultSources,
      sourceStatus: stale ? "stale" : "fresh"
    };
  }

  const state = mapDashboardState(baseCandidate.state);

  return {
    teamKey,
    displayName: team.displayName,
    league: team.league,
    state,
    opponent: baseCandidate.opponent,
    homeAway: baseCandidate.homeAway,
    startTime: scheduleCandidate?.startTime ?? baseCandidate.startTime,
    score: state === "live" ? scoreCandidate?.score ?? baseCandidate.score : baseCandidate.score,
    broadcasts:
      broadcastChoice.source === "manual"
        ? broadcastChoice.broadcasts // an owner's override is authoritative
        : withUsualChannel(broadcastChoice.broadcasts, team.regionalNetwork, baseCandidate.homeAway),
    gameUrl: candidates.find((c) => c.gameUrl && matchesEvent(c, baseCandidate))?.gameUrl ?? null,
    statusText: state === "live" ? scoreCandidate?.statusText ?? baseCandidate.statusText ?? null : null,
    seasonContext,
    sources: {
      score: scoreCandidate?.scoreSource ?? team.defaultSources.score,
      schedule: scheduleCandidate?.scheduleSource ?? team.defaultSources.schedule,
      broadcast: broadcastChoice.source ?? team.defaultSources.broadcast
    },
    sourceStatus: stale ? "stale" : "fresh"
  };
}

/**
 * Season context (record, ranking, recent results) is additive metadata: prefer the
 * candidate that describes the same event as the card, then fall back to any candidate
 * that carries context so an off-season team still shows its record.
 */
function pickSeasonContext(
  candidates: SourceCandidate[],
  baseCandidate: SourceCandidate | undefined
) {
  const withContext = candidates.filter((candidate) => candidate.context);

  if (withContext.length === 0) {
    return null;
  }

  const matching = withContext.find((candidate) => matchesEvent(candidate, baseCandidate));

  return (matching ?? withContext[0]).context ?? null;
}

function pickBaseCandidate(candidates: SourceCandidate[]) {
  return [...candidates].sort((left, right) => {
    const stateDelta = STATE_PRIORITY[left.state] - STATE_PRIORITY[right.state];

    if (stateDelta !== 0) {
      return stateDelta;
    }

    const leftScore = left.scoreSource ? SCORE_PRIORITY[left.scoreSource] : 5;
    const rightScore = right.scoreSource ? SCORE_PRIORITY[right.scoreSource] : 5;

    if (leftScore !== rightScore) {
      return leftScore - rightScore;
    }

    const leftTime = left.startTime ? new Date(left.startTime).getTime() : Number.MAX_SAFE_INTEGER;
    const rightTime = right.startTime ? new Date(right.startTime).getTime() : Number.MAX_SAFE_INTEGER;

    return leftTime - rightTime;
  })[0];
}

function pickScoreCandidate(candidates: SourceCandidate[], baseCandidate?: SourceCandidate) {
  return candidates
    .filter((candidate) => candidate.scoreSource)
    .filter((candidate) => matchesEvent(candidate, baseCandidate))
    .sort((left, right) => {
      const leftPriority = left.scoreSource ? SCORE_PRIORITY[left.scoreSource] : 5;
      const rightPriority = right.scoreSource ? SCORE_PRIORITY[right.scoreSource] : 5;

      return leftPriority - rightPriority;
    })[0];
}

function pickScheduleCandidate(candidates: SourceCandidate[], baseCandidate?: SourceCandidate) {
  return candidates
    .filter((candidate) => candidate.scheduleSource)
    .filter((candidate) => matchesEvent(candidate, baseCandidate))
    .sort((left, right) => {
      const leftPriority = left.scheduleSource ? SCHEDULE_PRIORITY[left.scheduleSource] : 5;
      const rightPriority = right.scheduleSource ? SCHEDULE_PRIORITY[right.scheduleSource] : 5;

      return leftPriority - rightPriority;
    })[0];
}

function pickBroadcasts(
  candidates: SourceCandidate[],
  baseCandidate: SourceCandidate | undefined,
  teamKey: TeamKey
): {
  broadcasts: BroadcastInfo[];
  source: BroadcastSource | undefined;
} {
  const override = findOverride(teamKey, baseCandidate);

  if (override) {
    return {
      broadcasts: override.broadcasts,
      source: "manual"
    };
  }

  // Only what the tracked team's fans can watch: national feeds and the team's own side's
  // local feed (ESPN lists e.g. only the home team's channels for some games).
  const side = baseCandidate?.homeAway;
  const relevant = (item: SourceCandidate) =>
    item.broadcasts.filter(
      (b) => b.market === "national" || side === "neutral" || !side || b.market === side
    );
  const candidate = candidates
    .filter((item) => item.broadcastSource && relevant(item).length > 0)
    .filter((item) => matchesEvent(item, baseCandidate))
    .sort((left, right) => {
      const leftPriority = left.broadcastSource ? BROADCAST_PRIORITY[left.broadcastSource] : 10;
      const rightPriority = right.broadcastSource ? BROADCAST_PRIORITY[right.broadcastSource] : 10;

      return leftPriority - rightPriority;
    })[0];

  return {
    broadcasts: uniqueBroadcasts(candidate ? relevant(candidate) : []),
    source: candidate?.broadcastSource
  };
}

/**
 * A pro team's regional network carries its games unless a national network has them: when no
 * source lists a national TV feed or the team's own side's feed, show the regional network,
 * marked as inferred ("usual channel"), rather than nothing.
 */
export function withUsualChannel(
  broadcasts: BroadcastInfo[],
  regionalNetwork: string | undefined,
  side: SourceCandidate["homeAway"]
): BroadcastInfo[] {
  if (!regionalNetwork || (side !== "home" && side !== "away")) {
    return broadcasts;
  }
  // Any national feed (TV or a streaming exclusive such as Prime Video or Apple TV) or the
  // team's own feed means the regional network is not a safe guess.
  const covered = broadcasts.some((b) => b.market === side || b.market === "national");
  return covered
    ? broadcasts
    : [...broadcasts, { name: regionalNetwork, kind: "tv", market: side, inferred: true }];
}

function findOverride(teamKey: TeamKey, baseCandidate: SourceCandidate | undefined) {
  const overrides = manualOverrides.overrides as ManualBroadcastOverride[];

  if (!baseCandidate) {
    return null;
  }

  return (
    overrides.find((override) => {
      if (override.teamKey !== teamKey) {
        return false;
      }

      if (override.date && baseCandidate.startTime?.slice(0, 10) !== override.date) {
        return false;
      }

      if (
        override.opponentIncludes &&
        !normalizeName(baseCandidate.opponent).includes(normalizeName(override.opponentIncludes))
      ) {
        return false;
      }

      return true;
    }) ?? null
  );
}

function matchesEvent(candidate: SourceCandidate, baseCandidate: SourceCandidate | undefined) {
  if (!baseCandidate) {
    return true;
  }

  if (candidate === baseCandidate) {
    return true;
  }

  const sameOpponent =
    normalizeName(candidate.opponent) !== "" &&
    normalizeName(candidate.opponent) === normalizeName(baseCandidate.opponent);

  if (sameOpponent) {
    return true;
  }

  if (candidate.startTime && baseCandidate.startTime) {
    const diff = Math.abs(
      new Date(candidate.startTime).getTime() - new Date(baseCandidate.startTime).getTime()
    );

    if (diff <= 6 * 60 * 60 * 1000) {
      return candidate.homeAway === baseCandidate.homeAway || candidate.homeAway === null;
    }
  }

  return false;
}

function isTeamStale(
  teamKey: TeamKey,
  snapshots: SourceSnapshot[],
  scoreCandidate: SourceCandidate | undefined,
  scheduleCandidate: SourceCandidate | undefined,
  broadcastSource: BroadcastSource | undefined
) {
  const team = trackedTeamMap.get(teamKey);

  if (!team) {
    return false;
  }

  const relevantSources = getRelevantSources(team.league);
  const relevant = snapshots.filter((snapshot) => relevantSources.includes(snapshot.source));
  // A degraded source only makes a team stale when no other relevant source is still
  // reporting fresh data for it; otherwise one flaky provider would mislabel a card that
  // is being served correctly by the rest of the ladder.
  const hasFreshCoverage = relevant.some(
    (snapshot) => !snapshot.stale && Boolean(snapshot.candidates[teamKey])
  );

  return relevant.some((snapshot) => {
    if (!snapshot.stale) {
      return false;
    }

    const candidate = snapshot.candidates[teamKey];

    if (!candidate) {
      return !hasFreshCoverage && hasRelevantFailure(team.league, [snapshot]);
    }

    return (
      candidate === scoreCandidate ||
      candidate === scheduleCandidate ||
      candidate.broadcastSource === broadcastSource
    );
  });
}

function hasRelevantFailure(league: DashboardTeam["league"], snapshots: SourceSnapshot[]) {
  const relevantSources = getRelevantSources(league);

  return snapshots.some(
    (snapshot) => snapshot.stale && snapshot.error && relevantSources.includes(snapshot.source)
  );
}

function getRelevantSources(league: DashboardTeam["league"]) {
  switch (league) {
    case "MLB":
      return ["mlb"];
    case "NBA":
      return ["nba", "espn"];
    case "NHL":
      return ["nhl"];
    case "NFL":
      return ["espn"];
    case "NCAAF":
      return ["espn", "mgoblue"];
    default:
      return ["ncaa", "mgoblue", "espn"];
  }
}

function mapDashboardState(state: SourceCandidate["state"]): DashboardState {
  switch (state) {
    case "live":
      return "live";
    case "upcoming":
      return "upcoming";
    default:
      return "season-complete";
  }
}
