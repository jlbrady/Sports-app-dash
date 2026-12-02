import { trackedTeams } from "@/config/tracked-teams";
import { fetchJson, fetchText } from "@/lib/sports/fetch-utils";
import { chooseLiveOrNext, matchTeamAlias } from "@/lib/sports/source-helpers";
import type { SourceCandidate, SourceSnapshot } from "@/lib/sports/types";

type JsonLike = string | number | boolean | null | JsonLike[] | { [key: string]: JsonLike };

export async function fetchNcaaSnapshot(now = new Date()): Promise<SourceSnapshot> {
  let parsedCount = 0;
  const pages = [
    {
      url: "https://www.ncaa.com/scoreboard/basketball-men/d1",
      teamKey: "michigan-basketball"
    },
    {
      url: "https://www.ncaa.com/scoreboard/icehockey-men/d1",
      teamKey: "michigan-hockey"
    }
  ] as const;

  const entries = await Promise.all(
    pages.map(async ({ url, teamKey }) => {
      const html = await fetchText(url);
      const endpoint = extractNcaaJsonEndpoint(html);

      if (!endpoint) {
        return [teamKey, null] as const;
      }

      const data = await fetchJson<JsonLike>(endpoint);
      const trackedTeam = trackedTeams.find((team) => team.teamKey === teamKey)!;
      const candidates = collectContestObjects(data)
        .map((contest) => toNcaaCandidate(contest, trackedTeam, teamKey))
        .filter(
          (candidate): candidate is NonNullable<ReturnType<typeof toNcaaCandidate>> =>
            Boolean(candidate)
        );
      parsedCount += candidates.length;

      return [teamKey, chooseLiveOrNext(candidates, now) ?? null] as const;
    })
  );

  return {
    source: "ncaa",
    stale: false,
    parsedCount,
    candidates: Object.fromEntries(entries)
  };
}

/**
 * The scoreboard page embeds its data URLs as a JSON array (one URL until late 2026, three
 * since: conferences, the month's schedule and the day's contests). Take the contests one,
 * or the only URL on an older page.
 */
export function extractNcaaJsonEndpoint(html: string) {
  const array = html.match(/"json":\[([^\]]*)\]/)?.[1];
  if (!array) {
    return null;
  }
  const urls = [...array.matchAll(/"(https:\\\/\\\/sdataprod\.ncaa\.com[^"]+)"/g)].map((match) =>
    match[1].replaceAll("\\/", "/").replaceAll("\\u0026", "&").replaceAll('\\"', '"')
  );

  // The day's contests; else the array's last URL (contests come last in every version seen).
  return urls.find((url) => url.includes("GetContests")) ?? urls.at(-1) ?? null;
}

function collectContestObjects(value: JsonLike): Array<Record<string, JsonLike>> {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => collectContestObjects(entry));
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  const object = value as Record<string, JsonLike>;
  const nested = Object.values(object).flatMap((entry) => collectContestObjects(entry));
  const keys = Object.keys(object);

  if (
    keys.some((key) =>
      ["homeCompetitor", "awayCompetitor", "competitors", "homeTeam", "awayTeam", "contest"].includes(key)
    )
  ) {
    return [object, ...nested];
  }

  return nested;
}

function toNcaaCandidate(
  contest: Record<string, JsonLike>,
  trackedTeam: (typeof trackedTeams)[number],
  teamKey: SourceCandidate["teamKey"]
) {
  const competitors = getCompetitors(contest);

  if (competitors.length < 2) {
    return null;
  }

  const tracked = competitors.find((competitor) => matchTeamAlias(trackedTeam, readTeamName(competitor)));
  const opponent = competitors.find((competitor) => competitor !== tracked);

  if (!tracked || !opponent) {
    return null;
  }

  const state = mapNcaaState(findFirstString(contest, ["gameState", "state", "status"]));

  if (!state) {
    return null;
  }

  const rawStart =
    findFirstString(contest, ["startTime", "startDate", "startDateTime", "date"]) ??
    findFirstString(contest, ["contestDate"]);
  // Only an instant the rest of the app can format; a bare "7:00 PM ET" or "TBA" becomes a
  // missing start ("Schedule pending") instead of a RangeError on render (bug hunt M15).
  const startTime = toValidIso(rawStart);

  return {
    teamKey,
    state,
    opponent: readTeamName(opponent),
    homeAway: tracked === competitors[0] ? "home" : "away",
    startTime,
    score: state === "live"
      ? {
          team: readTeamScore(tracked),
          opponent: readTeamScore(opponent)
        }
      : null,
    broadcasts: [],
    scoreSource: "ncaa"
  } satisfies SourceCandidate;
}

function getCompetitors(contest: Record<string, JsonLike>) {
  if (Array.isArray(contest.competitors)) {
    return contest.competitors.filter(isObject);
  }

  if (isObject(contest.homeCompetitor) && isObject(contest.awayCompetitor)) {
    return [contest.homeCompetitor, contest.awayCompetitor];
  }

  if (isObject(contest.homeTeam) && isObject(contest.awayTeam)) {
    return [contest.homeTeam, contest.awayTeam];
  }

  if (isObject(contest.contest)) {
    return getCompetitors(contest.contest);
  }

  return [];
}

function isObject(value: JsonLike): value is Record<string, JsonLike> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readTeamName(value: Record<string, JsonLike>) {
  const direct = [
    value.name,
    value.shortName,
    value.fullName,
    isObject(value.team) ? value.team.displayName : null,
    isObject(value.team) ? value.team.shortDisplayName : null,
    isObject(value.team) ? value.team.name : null,
    isObject(value.school) ? value.school.name : null
  ].find((entry) => typeof entry === "string");

  return typeof direct === "string" ? direct : null;
}

function readTeamScore(value: Record<string, JsonLike>) {
  const raw = [
    value.score,
    value.points,
    isObject(value.team) ? value.team.score : null
  ].find((entry) => typeof entry === "number" || typeof entry === "string");

  return Number(raw ?? 0);
}

function findFirstString(value: JsonLike, keys: string[]): string | null {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const nested = findFirstString(entry, keys);

      if (nested) {
        return nested;
      }
    }

    return null;
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  const object = value as Record<string, JsonLike>;

  for (const key of keys) {
    const candidate = object[key];

    if (typeof candidate === "string" && candidate.length > 0) {
      return candidate;
    }
  }

  for (const nestedValue of Object.values(object)) {
    const nested = findFirstString(nestedValue, keys);

    if (nested) {
      return nested;
    }
  }

  return null;
}

function mapNcaaState(status: string | null) {
  const normalized = (status ?? "").toLowerCase();

  if (["live", "in progress", "in"].includes(normalized)) {
    return "live" as const;
  }

  if (["scheduled", "pre", "preview", "upcoming"].includes(normalized)) {
    return "upcoming" as const;
  }

  return null;
}

function toValidIso(value: string | null | undefined) {
  if (!value) {
    return null;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}
