import { trackedTeams } from "@/config/tracked-teams";
import { addDays, fetchJson, formatDateForApi } from "@/lib/sports/fetch-utils";
import { chooseLiveOrNext, inferBroadcastKind, marketFromToken, normalizeBroadcasts } from "@/lib/sports/source-helpers";
import type { BroadcastInfo, SourceCandidate, SourceSnapshot } from "@/lib/sports/types";

interface MlbScheduleResponse {
  dates?: Array<{
    games?: MlbGame[];
  }>;
}

interface MlbGame {
  gameDate?: string;
  status?: {
    abstractGameState?: string;
    codedGameState?: string;
    detailedState?: string;
  };
  teams?: {
    away?: {
      team?: {
        id?: number;
        name?: string;
      };
      score?: number;
    };
    home?: {
      team?: {
        id?: number;
        name?: string;
      };
      score?: number;
    };
  };
  broadcasts?: Array<{
    name?: string;
    type?: string;
    isNational?: boolean;
    homeAway?: string;
    availableForStreaming?: boolean;
  }>;
}

export async function fetchMlbSnapshot(now = new Date()): Promise<SourceSnapshot> {
  const mlbTeams = trackedTeams.filter((team) => team.league === "MLB");
  let parsedCount = 0;

  const responses = await Promise.all(
    mlbTeams.map(async (team) => {
      const startDate = formatDateForApi(addDays(now, -1));
      const endDate = formatDateForApi(addDays(now, 7));
      const url =
        "https://statsapi.mlb.com/api/v1/schedule" +
        `?sportId=1&teamId=${team.leagueTeamId}&startDate=${startDate}&endDate=${endDate}&hydrate=broadcasts(all)`;

      const data = await fetchJson<MlbScheduleResponse>(url);
      const games = (data.dates ?? []).flatMap((date) => date.games ?? []);
      const candidates = games
        .map((game) => toMlbCandidate(game, team.leagueTeamId ?? 0, team.teamKey))
        .filter(
          (candidate): candidate is NonNullable<ReturnType<typeof toMlbCandidate>> =>
            Boolean(candidate)
        );
      parsedCount += candidates.length;

      return [team.teamKey, chooseLiveOrNext(candidates, now) ?? null] as const;
    })
  );

  return {
    source: "mlb",
    stale: false,
    parsedCount,
    candidates: Object.fromEntries(responses)
  };
}

function toMlbCandidate(game: MlbGame, teamId: number, teamKey: SourceCandidate["teamKey"]) {
  const away = game.teams?.away;
  const home = game.teams?.home;

  if (!away?.team?.id || !home?.team?.id) {
    return null;
  }

  const isAway = away.team.id === teamId;

  if (!isAway && home.team.id !== teamId) {
    return null;
  }

  const tracked = isAway ? away : home;
  const opponent = isAway ? home : away;
  const state = mapMlbState(game.status?.abstractGameState, game.status?.codedGameState);

  if (!state) {
    return null;
  }

  return {
    teamKey,
    state,
    opponent: opponent.team?.name ?? null,
    homeAway: isAway ? "away" : "home",
    startTime: game.gameDate ?? null,
    score: state === "live"
      ? {
          team: tracked.score ?? 0,
          opponent: opponent.score ?? 0
        }
      : null,
    broadcasts: normalizeBroadcasts(toMlbBroadcasts(game.broadcasts ?? [])),
    scoreSource: "mlb",
    scheduleSource: "mlb",
    broadcastSource: "mlb",
    statusText: game.status?.detailedState ?? null
  } satisfies SourceCandidate;
}

function mapMlbState(abstractState?: string, codedState?: string) {
  if (["Live", "Manager Challenge", "Review"].includes(abstractState ?? "")) {
    return "live" as const;
  }

  if (["I", "L", "M", "N"].includes(codedState ?? "")) {
    return "live" as const;
  }

  if (["Preview", "Pre-Game", "Delayed Start"].includes(abstractState ?? "")) {
    return "upcoming" as const;
  }

  if (["S", "P", "PW"].includes(codedState ?? "")) {
    return "upcoming" as const;
  }

  return null;
}

function toMlbBroadcasts(broadcasts: MlbGame["broadcasts"]): BroadcastInfo[] {
  return (broadcasts ?? [])
    .filter((broadcast) => broadcast.type === "TV" || broadcast.availableForStreaming)
    .map((broadcast) => ({
      name: broadcast.name ?? "TV",
      kind: inferBroadcastKind(broadcast.name ?? ""),
      market: broadcast.isNational ? "national" : marketFromToken(broadcast.homeAway)
    }));
}
