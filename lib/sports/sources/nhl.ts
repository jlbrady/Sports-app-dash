import { trackedTeams } from "@/config/tracked-teams";
import { fetchJson } from "@/lib/sports/fetch-utils";
import { chooseLiveOrNext, inferBroadcastKind, marketFromToken, normalizeBroadcasts } from "@/lib/sports/source-helpers";
import type { SourceCandidate, SourceSnapshot } from "@/lib/sports/types";

interface NhlScheduleResponse {
  games?: NhlGame[];
}

interface NhlGame {
  gameState?: string;
  startTimeUTC?: string;
  awayTeam?: {
    abbrev?: string;
    placeName?: {
      default?: string;
    };
    commonName?: {
      default?: string;
    };
    score?: number;
  };
  homeTeam?: {
    abbrev?: string;
    placeName?: {
      default?: string;
    };
    commonName?: {
      default?: string;
    };
    score?: number;
  };
  tvBroadcasts?: Array<{
    market?: string;
    network?: string;
  }>;
}

export async function fetchNhlSnapshot(now = new Date()): Promise<SourceSnapshot> {
  const nhlTeams = trackedTeams.filter((team) => team.league === "NHL");
  const season = getNhlSeason(now);
  let parsedCount = 0;

  const entries = await Promise.all(
    nhlTeams.map(async (team) => {
      const url = `https://api-web.nhle.com/v1/club-schedule-season/${team.leagueAbbreviation}/${season}`;
      const data = await fetchJson<NhlScheduleResponse>(url);
      const mapped = (data.games ?? [])
        .map((game) => toNhlCandidate(game, team.leagueAbbreviation ?? "", team.teamKey))
        .filter(
          (candidate): candidate is NonNullable<ReturnType<typeof toNhlCandidate>> =>
            Boolean(candidate)
        );
      parsedCount += mapped.length;
      const candidates = mapped.filter((candidate) => {
          if (!candidate.startTime) {
            return candidate.state === "live";
          }

          const gameTime = new Date(candidate.startTime).getTime();
          return candidate.state === "live" || gameTime <= now.getTime() + 7 * 24 * 60 * 60 * 1000;
        });

      return [team.teamKey, chooseLiveOrNext(candidates, now) ?? null] as const;
    })
  );

  return {
    source: "nhl",
    stale: false,
    parsedCount,
    candidates: Object.fromEntries(entries)
  };
}

function toNhlCandidate(
  game: NhlGame,
  teamAbbreviation: string,
  teamKey: SourceCandidate["teamKey"]
) {
  const awayAbbrev = game.awayTeam?.abbrev;
  const homeAbbrev = game.homeTeam?.abbrev;

  if (!awayAbbrev || !homeAbbrev) {
    return null;
  }

  const isAway = awayAbbrev === teamAbbreviation;

  if (!isAway && homeAbbrev !== teamAbbreviation) {
    return null;
  }

  const tracked = isAway ? game.awayTeam : game.homeTeam;
  const opponent = isAway ? game.homeTeam : game.awayTeam;
  const state = mapNhlState(game.gameState);

  if (!state) {
    return null;
  }

  return {
    teamKey,
    state,
    opponent: `${opponent?.placeName?.default ?? ""} ${opponent?.commonName?.default ?? ""}`.trim() || null,
    homeAway: isAway ? "away" : "home",
    startTime: game.startTimeUTC ?? null,
    score: state === "live"
      ? {
          team: tracked?.score ?? 0,
          opponent: opponent?.score ?? 0
        }
      : null,
    broadcasts: normalizeBroadcasts(
      (game.tvBroadcasts ?? []).map((broadcast) => ({
        name: broadcast.network ?? "TV",
        kind: inferBroadcastKind(broadcast.network ?? ""),
        market: marketFromToken(broadcast.market)
      }))
    ),
    scoreSource: "nhl",
    scheduleSource: "nhl",
    broadcastSource: "nhl"
  } satisfies SourceCandidate;
}

export function mapNhlState(gameState?: string) {
  if (["LIVE", "CRIT"].includes(gameState ?? "")) {
    return "live" as const;
  }

  if (["FUT", "PRE"].includes(gameState ?? "")) {
    return "upcoming" as const;
  }

  if (gameState === "OFF") {
    return "final" as const;
  }

  return null;
}

function getNhlSeason(now: Date) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const startYear = month >= 9 ? year : year - 1;

  return `${startYear}${startYear + 1}`;
}
