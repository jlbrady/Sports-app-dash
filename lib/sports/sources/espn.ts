import type { TrackedTeam } from "@/config/tracked-teams";
import { trackedTeams } from "@/config/tracked-teams";
import { fetchJson } from "@/lib/sports/fetch-utils";
import { chooseLiveOrNext, inferBroadcastKind, matchTeamAlias, normalizeBroadcasts } from "@/lib/sports/source-helpers";
import type {
  BroadcastMarket,
  CandidateState,
  ScoreInfo,
  SeasonResult,
  SourceCandidate,
  SourceSnapshot,
  TeamKey,
  TeamSeasonContext
} from "@/lib/sports/types";

/**
 * ESPN public site API.
 *
 * `site.api.espn.com` is blocked from some networks (Akamai 403); the `site.web.api`
 * host serves the same payloads and is the one used here.
 */
export const ESPN_SITE_API = "https://site.web.api.espn.com/apis/site/v2/sports";

/** How far ahead an upcoming game still counts as the team's "next window". */
const UPCOMING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const RECENT_RESULT_LIMIT = 3;

export interface EspnCompetitor {
  id?: string;
  homeAway?: "home" | "away";
  /** The scoreboard endpoint sends a string; the schedule endpoint sends `{ value, displayValue }`. */
  score?: string | number | { value?: string | number; displayValue?: string };
  winner?: boolean;
  curatedRank?: { current?: number };
  records?: Array<{ type?: string; summary?: string }>;
  team?: {
    id?: string;
    displayName?: string;
    shortDisplayName?: string;
    name?: string;
    abbreviation?: string;
  };
}

export interface EspnCompetition {
  date?: string;
  neutralSite?: boolean;
  competitors?: EspnCompetitor[];
  broadcasts?: Array<{
    names?: string[];
    media?: { shortName?: string };
    /** The scoreboard sends "national"/"home"/"away"; the schedule sends `{ type: "Home" }`. */
    market?: string | { type?: string };
  }>;
  geoBroadcasts?: Array<{ media?: { shortName?: string }; market?: string | { type?: string } }>;
  venue?: { fullName?: string };
  status?: { type?: { state?: string; completed?: boolean; shortDetail?: string; description?: string } };
}

export interface EspnEvent {
  id?: string;
  date?: string;
  name?: string;
  links?: Array<{ href?: string; rel?: string[] }>;
  competitions?: EspnCompetition[];
  status?: { type?: { state?: string; completed?: boolean } };
}

export interface EspnTeamResponse {
  team?: {
    id?: string;
    displayName?: string;
    standingSummary?: string;
    rank?: number | { current?: number };
    record?: { items?: Array<{ type?: string; summary?: string }> };
  };
}

export interface EspnScheduleResponse {
  events?: EspnEvent[];
}

interface EspnRankingsResponse {
  rankings?: Array<{
    name?: string;
    shortName?: string;
    ranks?: Array<{ current?: number; team?: { id?: string } }>;
  }>;
}

export interface EspnRanking {
  rank: number;
  source: string | null;
}

/**
 * Fetches one snapshot covering every tracked team that has an ESPN id.
 *
 * Each team is fetched independently so a single failing provider request cannot
 * blank out the whole source; the snapshot only fails when every team fails.
 */
export async function fetchEspnSnapshot(now = new Date()): Promise<SourceSnapshot> {
  const espnTeams = trackedTeams.filter((team) => team.espnSportPath && team.espnTeamId);
  const sportPaths = Array.from(
    new Set(espnTeams.map((team) => team.espnSportPath).filter((path): path is string => Boolean(path)))
  );
  const [rankings, scoreboards] = await Promise.all([
    // Polls exist only for college sports; pro leagues 404 on /rankings.
    fetchEspnRankings(sportPaths.filter((path) => path.includes("college"))),
    fetchEspnScoreboards(sportPaths)
  ]);

  const settled = await Promise.allSettled(
    espnTeams.map(async (team) => {
      const [info, schedule] = await Promise.all([
        fetchJson<EspnTeamResponse>(
          `${ESPN_SITE_API}/${team.espnSportPath}/teams/${team.espnTeamId}`
        ),
        fetchJson<EspnScheduleResponse>(
          `${ESPN_SITE_API}/${team.espnSportPath}/teams/${team.espnTeamId}/schedule`
        )
      ]);

      const events = schedule.events ?? [];
      const candidate = withLiveScoreboard(
        pickEspnCandidate(events, team, now),
        scoreboards.get(team.espnSportPath ?? "") ?? [],
        team
      );
      const context = buildEspnSeasonContext({
        team,
        info,
        events,
        ranking: rankings.get(rankingKey(team)) ?? null
      });

      return {
        candidate: candidate ? { ...candidate, context: context ?? null } : null,
        context: context ?? null,
        parsed: events.length
      };
    })
  );

  const candidates: Partial<Record<TeamKey, SourceCandidate | null>> = {};
  const contexts: Partial<Record<TeamKey, TeamSeasonContext>> = {};
  let parsedCount = 0;
  let successes = 0;
  let failures = 0;

  settled.forEach((result, index) => {
    const team = espnTeams[index];

    if (result.status === "fulfilled") {
      successes += 1;
      candidates[team.teamKey] = result.value.candidate;
      if (result.value.context) {
        contexts[team.teamKey] = result.value.context;
      }
      parsedCount += result.value.parsed;
      return;
    }

    failures += 1;
  });

  if (successes === 0 && failures > 0) {
    const firstError = settled.find((result) => result.status === "rejected");
    const reason = firstError?.status === "rejected" ? firstError.reason : null;

    throw reason instanceof Error ? reason : new Error("ESPN requests failed");
  }

  return {
    source: "espn",
    stale: false,
    parsedCount,
    candidates,
    contexts
  };
}

export function espnState(state?: string): CandidateState | null {
  if (state === "in") {
    return "live";
  }

  if (state === "pre") {
    return "upcoming";
  }

  if (state === "post") {
    return "final";
  }

  return null;
}

/**
 * The team-schedule payload reports live status but omits in-progress scores for some
 * sports (MLB in particular). The day's scoreboard carries those scores, so live
 * candidates are enriched from it.
 */
function withLiveScoreboard(
  candidate: SourceCandidate | null,
  scoreboardEvents: EspnEvent[],
  team: TrackedTeam
): SourceCandidate | null {
  if (!candidate || candidate.state !== "live") {
    return candidate;
  }

  const event = scoreboardEvents.find((entry) =>
    (entry.competitions?.[0]?.competitors ?? []).some(
      (competitor) => competitor.team?.id && String(competitor.team.id) === String(team.espnTeamId)
    )
  );

  if (!event) {
    return candidate;
  }

  const liveCandidate = toEspnCandidate(event, team);

  if (!liveCandidate) {
    return candidate;
  }

  return {
    ...candidate,
    score: candidate.score ?? liveCandidate.score,
    broadcasts: candidate.broadcasts.length > 0 ? candidate.broadcasts : liveCandidate.broadcasts,
    broadcastSource:
      candidate.broadcastSource ?? (liveCandidate.broadcasts.length > 0 ? "espn" : undefined),
    statusText: liveCandidate.statusText ?? candidate.statusText
  } satisfies SourceCandidate;
}

export function pickEspnCandidate(
  events: EspnEvent[],
  team: TrackedTeam,
  now = new Date()
): SourceCandidate | null {
  const candidates = events
    .map((event) => toEspnCandidate(event, team))
    .filter((candidate): candidate is SourceCandidate => Boolean(candidate))
    .filter((candidate) => candidate.state !== "final")
    .filter((candidate) => {
      if (candidate.state === "live" || !candidate.startTime) {
        return candidate.state === "live";
      }

      const start = new Date(candidate.startTime).getTime();

      return start <= now.getTime() + UPCOMING_WINDOW_MS;
    });

  return chooseLiveOrNext(candidates, now) ?? null;
}

export function toEspnCandidate(event: EspnEvent, team: TrackedTeam): SourceCandidate | null {
  const competition = event.competitions?.[0];
  const competitors = competition?.competitors ?? [];
  const tracked = findTrackedCompetitor(competitors, team);
  const opponent = competitors.find((competitor) => competitor !== tracked);
  const state = espnState(competition?.status?.type?.state);

  if (!competition || !tracked || !opponent || !state) {
    return null;
  }

  const broadcasts = toEspnBroadcasts(competition);
  const startTime = competition.date ?? event.date ?? null;

  return {
    teamKey: team.teamKey,
    state,
    opponent: readCompetitorName(opponent),
    homeAway: tracked.homeAway ?? null,
    startTime,
    score: state === "live" ? toScore(tracked, opponent) : null,
    broadcasts,
    scoreSource: "espn",
    scheduleSource: "espn",
    broadcastSource: broadcasts.length > 0 ? "espn" : undefined,
    statusText: competition.status?.type?.shortDetail ?? competition.status?.type?.description ?? null,
    gameUrl: espnGameUrl(event)
  } satisfies SourceCandidate;
}

export function buildEspnSeasonContext({
  team,
  info,
  events,
  ranking
}: {
  team: TrackedTeam;
  info: EspnTeamResponse | null;
  events: EspnEvent[] | null;
  ranking?: EspnRanking | null;
}): TeamSeasonContext | null {
  const record = readEspnRecord(info);
  const standing = info?.team?.standingSummary ?? null;
  const inlineRank = readEspnInlineRank(info);
  const resolvedRanking = ranking ?? inlineRank;
  const results = selectRecentResults(events ?? [], team, RECENT_RESULT_LIMIT);

  if (!record && !standing && !resolvedRanking && results.length === 0) {
    return null;
  }

  return {
    record,
    ranking: resolvedRanking ? `#${resolvedRanking.rank}` : null,
    rankingSource: resolvedRanking?.source ?? null,
    standing,
    lastResult: results[0] ?? null,
    recentResults: results
  } satisfies TeamSeasonContext;
}

export function selectRecentResults(
  events: EspnEvent[],
  team: TrackedTeam,
  limit = RECENT_RESULT_LIMIT
): SeasonResult[] {
  return events
    .map((event) => toSeasonResult(event, team))
    .filter((result): result is SeasonResult => Boolean(result))
    .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime())
    .slice(0, limit);
}

export function toSeasonResult(event: EspnEvent, team: TrackedTeam): SeasonResult | null {
  const competition = event.competitions?.[0];

  if (competition?.status?.type?.state !== "post") {
    return null;
  }

  const competitors = competition.competitors ?? [];
  const tracked = findTrackedCompetitor(competitors, team);
  const opponent = competitors.find((competitor) => competitor !== tracked);
  const date = competition.date ?? event.date ?? null;

  if (!tracked || !opponent || !date) {
    return null;
  }

  const score = toScore(tracked, opponent);

  if (!score) {
    return null;
  }

  return {
    opponent: readCompetitorName(opponent) ?? "Opponent",
    homeAway: tracked.homeAway ?? null,
    teamScore: score.team,
    opponentScore: score.opponent,
    outcome: score.team > score.opponent ? "W" : score.team < score.opponent ? "L" : "T",
    date,
    neutralSite: competition.neutralSite ?? false
  } satisfies SeasonResult;
}

function findTrackedCompetitor(competitors: EspnCompetitor[], team: TrackedTeam) {
  const byId = competitors.find(
    (competitor) => competitor.team?.id && String(competitor.team.id) === String(team.espnTeamId)
  );

  if (byId) {
    return byId;
  }

  return competitors.find((competitor) => matchTeamAlias(team, readCompetitorName(competitor)));
}

function readCompetitorName(competitor: EspnCompetitor | undefined) {
  return (
    competitor?.team?.displayName ??
    competitor?.team?.shortDisplayName ??
    competitor?.team?.name ??
    null
  );
}

function toScore(tracked: EspnCompetitor, opponent: EspnCompetitor): ScoreInfo | null {
  const teamScore = readScoreValue(tracked.score);
  const opponentScore = readScoreValue(opponent.score);

  if (teamScore === null || opponentScore === null) {
    return null;
  }

  return { team: teamScore, opponent: opponentScore };
}

function readScoreValue(value: EspnCompetitor["score"]) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "object") {
    const nested = value.value ?? value.displayValue;
    const parsed = Number(nested);

    return Number.isNaN(parsed) ? null : parsed;
  }

  const parsed = Number(value);

  return Number.isNaN(parsed) ? null : parsed;
}

function toEspnBroadcasts(competition: EspnCompetition) {
  const entries = [
    ...(competition.broadcasts ?? []).flatMap((broadcast) =>
      [...(broadcast.names ?? []), broadcast.media?.shortName ?? ""].map((name) => ({
        name,
        market: broadcast.market
      }))
    ),
    ...(competition.geoBroadcasts ?? []).map((broadcast) => ({
      name: broadcast.media?.shortName ?? "",
      market: broadcast.market
    }))
  ].filter((entry) => Boolean(entry.name));

  return normalizeBroadcasts(
    entries.map((entry) => ({
      name: entry.name,
      kind: inferBroadcastKind(entry.name),
      market: espnMarket(entry.market)
    }))
  );
}

/** ESPN's market for a broadcast: a team's local feed is "home"/"away", never national. */
export function espnMarket(market: string | { type?: string } | undefined): BroadcastMarket {
  const token = (typeof market === "string" ? market : market?.type ?? "").toLowerCase();

  return token === "home" ? "home" : token === "away" ? "away" : "national";
}

/** The ESPN game page (gamecast, box score), from the event's own links. */
export function espnGameUrl(event: EspnEvent): string | null {
  const href = (event.links ?? [])
    .map((link) => link.href ?? "")
    .find((url) => /^https:\/\/www\.espn\.com\/[a-z-]+\/game\/_\/gameId\/\d+/.test(url));

  return href ? href.replace(/(gameId\/\d+).*$/, "$1") : null;
}

function readEspnRecord(info: EspnTeamResponse | null) {
  const items = info?.team?.record?.items ?? [];
  const overall = items.find((item) => item.type === "total") ?? items[0];

  return overall?.summary ?? null;
}

function readEspnInlineRank(info: EspnTeamResponse | null): EspnRanking | null {
  const rank = info?.team?.rank;
  const current = typeof rank === "number" ? rank : rank?.current;

  if (!current || current >= 99) {
    return null;
  }

  return { rank: current, source: null };
}

async function fetchEspnRankings(sportPaths: string[]) {
  const rankings = new Map<string, EspnRanking>();

  await Promise.all(
    sportPaths.map(async (sportPath) => {
      try {
        const data = await fetchJson<EspnRankingsResponse>(
          `${ESPN_SITE_API}/${sportPath}/rankings`
        );
        const poll =
          (data.rankings ?? []).find((entry) =>
            `${entry.name ?? ""} ${entry.shortName ?? ""}`.toUpperCase().includes("AP")
          ) ?? data.rankings?.[0];

        if (!poll) {
          return;
        }

        for (const rank of poll.ranks ?? []) {
          if (!rank.team?.id || typeof rank.current !== "number") {
            continue;
          }

          rankings.set(`${sportPath}:${rank.team.id}`, {
            rank: rank.current,
            source: poll.shortName ?? poll.name ?? "Poll"
          });
        }
      } catch {
        // Rankings are additive context; a failure must not fail the source.
      }
    })
  );

  return rankings;
}

async function fetchEspnScoreboards(sportPaths: string[]) {
  const scoreboards = new Map<string, EspnEvent[]>();

  await Promise.all(
    sportPaths.map(async (sportPath) => {
      try {
        const data = await fetchJson<{ events?: EspnEvent[] }>(
          `${ESPN_SITE_API}/${sportPath}/scoreboard`
        );

        scoreboards.set(sportPath, data.events ?? []);
      } catch {
        // Scoreboards only enrich live candidates; never fail the source for them.
      }
    })
  );

  return scoreboards;
}

function rankingKey(team: TrackedTeam) {
  return `${team.espnSportPath}:${team.espnTeamId}`;
}
