import { load } from "cheerio";

import { trackedTeams } from "@/config/tracked-teams";
import { fetchJson, fetchText } from "@/lib/sports/fetch-utils";
import { chooseLiveOrNext, inferBroadcastKind, matchTeamAlias, normalizeBroadcasts } from "@/lib/sports/source-helpers";
import { cleanLine, normalizeName } from "@/lib/sports/text-utils";
import type { BroadcastInfo, SourceCandidate, SourceSnapshot } from "@/lib/sports/types";

interface NbaScoreboardResponse {
  scoreboard?: {
    games?: NbaGame[];
  };
}

interface NbaGame {
  gameStatus?: number;
  gameTimeUTC?: string;
  homeTeam?: {
    teamId?: number;
    teamName?: string;
    teamCity?: string;
    score?: number;
  };
  awayTeam?: {
    teamId?: number;
    teamName?: string;
    teamCity?: string;
    score?: number;
  };
}

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export async function fetchNbaSnapshot(now = new Date()): Promise<SourceSnapshot> {
  const nbaTeams = trackedTeams.filter((team) => team.league === "NBA");
  let parsedCount = 0;

  // cdn.nba.com is blocked from some networks (Akamai 403). The schedule pages below are
  // an independent path, so a scoreboard failure must not take the whole source down.
  let scoreboardData: NbaScoreboardResponse = {};
  let scoreboardError: unknown = null;

  try {
    scoreboardData = await fetchJson<NbaScoreboardResponse>(
      "https://cdn.nba.com/static/json/liveData/scoreboard/todaysScoreboard_00.json"
    );
  } catch (error) {
    scoreboardError = error;
  }

  const scoreboardCandidates = new Map<string, SourceCandidate[]>();
  for (const team of nbaTeams) {
    scoreboardCandidates.set(team.teamKey, []);
  }

  for (const game of scoreboardData.scoreboard?.games ?? []) {
    for (const team of nbaTeams) {
      const candidate = toNbaScoreboardCandidate(game, team.leagueTeamId ?? 0, team.teamKey);

      if (candidate) {
        scoreboardCandidates.get(team.teamKey)?.push(candidate);
        parsedCount += 1;
      }
    }
  }

  const pageEntries = await Promise.all(
    nbaTeams.map(async (team) => {
      let pageCandidate: SourceCandidate | null = null;

      if (team.scheduleUrl) {
        try {
          pageCandidate = await fetchNbaScheduleCandidate(team.scheduleUrl, team, now);
        } catch {
          pageCandidate = null;
        }
      }

      if (pageCandidate) {
        parsedCount += 1;
      }

      const combined = [
        ...(scoreboardCandidates.get(team.teamKey) ?? []),
        ...(pageCandidate ? [pageCandidate] : [])
      ];

      return [team.teamKey, chooseLiveOrNext(combined, now) ?? null] as const;
    })
  );

  if (parsedCount === 0 && scoreboardError) {
    throw scoreboardError;
  }

  return {
    source: "nba",
    stale: false,
    parsedCount,
    ...(scoreboardError
      ? { error: scoreboardError instanceof Error ? scoreboardError.message : "NBA scoreboard unavailable" }
      : {}),
    candidates: Object.fromEntries(pageEntries)
  };
}

function toNbaScoreboardCandidate(
  game: NbaGame,
  teamId: number,
  teamKey: SourceCandidate["teamKey"]
) {
  const isAway = game.awayTeam?.teamId === teamId;

  if (!isAway && game.homeTeam?.teamId !== teamId) {
    return null;
  }

  const tracked = isAway ? game.awayTeam : game.homeTeam;
  const opponent = isAway ? game.homeTeam : game.awayTeam;
  const state = mapNbaState(game.gameStatus);

  if (!state) {
    return null;
  }

  return {
    teamKey,
    state,
    opponent: `${opponent?.teamCity ?? ""} ${opponent?.teamName ?? ""}`.trim() || null,
    homeAway: isAway ? "away" : "home",
    startTime: game.gameTimeUTC ?? null,
    score: state === "live"
      ? {
          team: Number(tracked?.score ?? 0),
          opponent: Number(opponent?.score ?? 0)
        }
      : null,
    broadcasts: [],
    scoreSource: "nba",
    scheduleSource: "nba"
  } satisfies SourceCandidate;
}

async function fetchNbaScheduleCandidate(scheduleUrl: string, team: (typeof trackedTeams)[number], now: Date) {
  const html = await fetchText(scheduleUrl);
  const events = parseNbaScheduleEvents(html, team.teamKey, team.displayName, team);
  const filtered = events.filter((event) => {
    if (!event.startTime) {
      return false;
    }

    const gameTime = new Date(event.startTime).getTime();
    return gameTime >= now.getTime() - 3 * 60 * 60 * 1000 && gameTime <= now.getTime() + 7 * 24 * 60 * 60 * 1000;
  });

  return chooseLiveOrNext(filtered, now) ?? null;
}

function parseNbaScheduleEvents(
  html: string,
  teamKey: SourceCandidate["teamKey"],
  displayName: string,
  team: (typeof trackedTeams)[number]
) {
  const $ = load(html);
  const scripts = $('script[type="application/ld+json"]').toArray();
  const events: SourceCandidate[] = [];

  for (const script of scripts) {
    const content = cleanLine($(script).html() ?? "");

    if (!content) {
      continue;
    }

    try {
      const parsed = JSON.parse(content) as JsonValue;
      const sportsEvents = collectSportsEvents(parsed);

      for (const event of sportsEvents) {
        const candidate = toNbaPageCandidate(event, teamKey, displayName, team);

        if (candidate) {
          events.push(candidate);
        }
      }
    } catch {
      continue;
    }
  }

  return events;
}

function collectSportsEvents(value: JsonValue): Record<string, JsonValue>[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectSportsEvents(item));
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  const current = value as Record<string, JsonValue>;
  const types = Array.isArray(current["@type"]) ? current["@type"] : [current["@type"]];
  const nested = Object.values(current).flatMap((entry) => collectSportsEvents(entry));

  if (types.some((type) => type === "SportsEvent")) {
    return [current, ...nested];
  }

  return nested;
}

function toNbaPageCandidate(
  event: Record<string, JsonValue>,
  teamKey: SourceCandidate["teamKey"],
  displayName: string,
  team: (typeof trackedTeams)[number]
) {
  const name = String(event.name ?? "");

  if (!normalizeName(name).includes(normalizeName(displayName))) {
    return null;
  }

  const opponent = extractOpponentFromEventName(name, team);
  const startTime = typeof event.startDate === "string" ? event.startDate : null;
  const broadcaster = extractBroadcastsFromEvent(event);

  if (!startTime) {
    return null;
  }

  return {
    teamKey,
    state: "upcoming",
    opponent,
    homeAway: inferHomeAway(name, team),
    startTime,
    score: null,
    broadcasts: normalizeBroadcasts(broadcaster),
    scheduleSource: "nba",
    broadcastSource: broadcaster.length > 0 ? "nba" : undefined
  } satisfies SourceCandidate;
}

function extractOpponentFromEventName(value: string, team: (typeof trackedTeams)[number]) {
  const cleaned = cleanLine(value);
  const parts = cleaned.split(/\s+(?:vs\.?|at)\s+/i);

  if (parts.length !== 2) {
    return cleaned;
  }

  const [left, right] = parts.map((part) => part.trim());
  return matchTeamAlias(team, left) ? right : left;
}

function inferHomeAway(value: string, team: (typeof trackedTeams)[number]) {
  const normalized = normalizeName(value);

  if (normalized.includes(" at ") && normalized.startsWith(normalizeName(team.displayName))) {
    return "away" as const;
  }

  return "home" as const;
}

function extractBroadcastsFromEvent(event: Record<string, JsonValue>): BroadcastInfo[] {
  const broadcasts: BroadcastInfo[] = [];
  const raw = event.broadcastOfEvent ?? event.description ?? null;

  if (typeof raw === "string") {
    const matches = raw.match(/watch(?: on)?:?\s*([^.;]+)/i);

    if (matches?.[1]) {
      broadcasts.push({
        name: matches[1].trim(),
        kind: inferBroadcastKind(matches[1]),
        market: "national"
      });
    }
  }

  return broadcasts;
}

function mapNbaState(gameStatus?: number) {
  if (gameStatus === 2) {
    return "live" as const;
  }

  if (gameStatus === 1) {
    return "upcoming" as const;
  }

  return null;
}
