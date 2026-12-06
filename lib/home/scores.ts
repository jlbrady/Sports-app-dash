/**
 * Live scores from ESPN's public scoreboards (the same free API the team schedules use,
 * lib/sports/sources/espn.ts), so the home page knows which games are in play whether or not
 * the model has an edge or a bet on them (owner, 2026-12-06: "I still don't see any live
 * games, ex. Arsenal"). The backend closes a game's edges at kick-off, so without this a game
 * with nothing riding on it vanished the moment it started.
 *
 * Server-only fetch; the parsed type is client-safe. Any failure just means no scores.
 */
import { ESPN_SITE_API, type EspnEvent } from "@/lib/sports/sources/espn";
import { fetchJson } from "@/lib/sports/fetch-utils";

const CACHE_MS = 30_000;
const TIMEOUT_MS = 4_000;

/**
 * Scoreboards read, by the league label the board uses. `featured` boards are ESPN's default
 * day view: their in-play games are added to the list. The full college basketball board
 * (every D1 game, 100+ on a Saturday) only puts scores on games already listed.
 */
const BOARDS: { league: string; path: string; query?: string; featured: boolean }[] = [
  { league: "NFL", path: "football/nfl", featured: true },
  { league: "NBA", path: "basketball/nba", featured: true },
  { league: "NHL", path: "hockey/nhl", featured: true },
  { league: "MLB", path: "baseball/mlb", featured: true },
  { league: "NCAAF", path: "football/college-football", featured: true },
  { league: "NCAAB", path: "basketball/mens-college-basketball", featured: true },
  { league: "NCAAB", path: "basketball/mens-college-basketball", query: "groups=50&limit=400", featured: false },
  { league: "NCAAH", path: "hockey/mens-college-hockey", featured: true },
  { league: "EPL", path: "soccer/eng.1", featured: true },
  { league: "UCL", path: "soccer/uefa.champions", featured: true }
];

export interface GameScore {
  league: string;
  away: string;
  home: string;
  startsAt: string | null;
  /** ESPN's state: before, in play, or over. */
  state: "pre" | "in" | "post";
  /** ESPN's short status: "HT", "2nd 08:14", "Final". */
  detail: string | null;
  score: { away: number; home: number } | null;
  /** From a featured board: its in-play game earns its own row. */
  featured: boolean;
}

const STATES = new Set(["pre", "in", "post"]);

function points(value: unknown): number | null {
  const raw = typeof value === "object" && value !== null ? ((value as { value?: unknown }).value ?? (value as { displayValue?: unknown }).displayValue) : value;
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function parseScoreboard(league: string, payload: unknown, featured = true): GameScore[] {
  const events = (payload as { events?: unknown })?.events;
  if (!Array.isArray(events)) return [];
  const out: GameScore[] = [];
  for (const event of events as EspnEvent[]) {
    const competition = event.competitions?.[0];
    const sides = competition?.competitors ?? [];
    const away = sides.find((c) => c.homeAway === "away");
    const home = sides.find((c) => c.homeAway === "home");
    const name = (c: typeof away) => c?.team?.displayName ?? c?.team?.shortDisplayName ?? c?.team?.name ?? null;
    const [awayName, homeName] = [name(away), name(home)];
    const state = competition?.status?.type?.state ?? event.status?.type?.state ?? "";
    if (!awayName || !homeName || !STATES.has(state)) continue;
    const [a, h] = [points(away?.score), points(home?.score)];
    out.push({
      league,
      away: awayName,
      home: homeName,
      startsAt: competition?.date ?? event.date ?? null,
      state: state as GameScore["state"],
      detail: competition?.status?.type?.shortDetail ?? null,
      score: state !== "pre" && a !== null && h !== null ? { away: a, home: h } : null,
      featured
    });
  }
  return out;
}

const cache = new Map<string, { at: number; scores: GameScore[] }>();

async function board({ league, path, query, featured }: (typeof BOARDS)[number]): Promise<GameScore[]> {
  const url = `${ESPN_SITE_API}/${path}/scoreboard${query ? `?${query}` : ""}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.scores;
  try {
    const scores = parseScoreboard(league, await fetchJson<unknown>(url, TIMEOUT_MS), featured);
    cache.set(url, { at: Date.now(), scores });
    return scores;
  } catch {
    // Keep the last good board for one more window rather than retrying a failing host.
    const scores = hit?.scores ?? [];
    cache.set(url, { at: Date.now(), scores });
    return scores;
  }
}

/** Today's games on every board; a game on two boards (featured and full) comes once, featured. */
export async function getGameScores(): Promise<GameScore[]> {
  const all = (await Promise.all(BOARDS.map(board))).flat();
  const seen = new Set<string>();
  return all.filter((s) => {
    const key = `${s.league}|${s.away}|${s.home}|${s.startsAt}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
