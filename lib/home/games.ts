/**
 * The home page's game-centred view: every edge, open bet and favourite-team game folded into
 * one record per game, so a game shows once with everything about it. Client-safe.
 */
import { cleanTeam, gameKey, sameMatch, sameTeam, splitEvent } from "./format";
import type { HomeEdge, HomePosition, HomeSnapshot, HomeTeam } from "./snapshot";
import type { GameScore } from "./scores";
import type { GameStream } from "./streams";

export interface Game {
  key: string;
  away: string;
  home: string;
  league: string;
  startsAt: string | null;
  /** Every favourite team playing in this game (both, when two favourites meet). */
  favourites: HomeTeam[];
  edges: HomeEdge[];
  positions: HomePosition[];
  /** Its stream on ppv.st, when one is listed. */
  stream: GameStream | null;
  /** ESPN's scoreboard entry, when the game is on one today. */
  score: GameScore | null;
}

export const LEAGUE_COLOR: Record<string, string> = {
  NBA: "#e03a3e",
  NHL: "#64748b",
  NFL: "#2e9e5b",
  MLB: "#3d7bd9",
  NCAAB: "#f28c28",
  NCAAMB: "#f28c28",
  NCAAF: "#c8a52a",
  NCAAH: "#5fb8d9",
  EPL: "#8f5cf2",
  UCL: "#3b5bdb"
};

export function leagueColor(league: string, fallback = "#8899aa") {
  return LEAGUE_COLOR[league] ?? fallback;
}

/** Typical length of a game, to tell "probably still on" from "awaiting result". */
const LEAGUE_HOURS: Record<string, number> = {
  NBA: 2.5,
  NHL: 2.7,
  NFL: 3.4,
  NCAAF: 3.6,
  NCAAB: 2.2,
  NCAAMB: 2.2,
  NCAAH: 2.7,
  MLB: 3.2,
  EPL: 2,
  UCL: 2
};

const isActive = (t: HomeTeam) => t.state === "live" || t.state === "upcoming";

/** Same two teams, starting within a few hours of each other (both times known). */
export function streamFor(game: Pick<Game, "away" | "home" | "startsAt">, streams: GameStream[]): GameStream | null {
  const start = game.startsAt ? new Date(game.startsAt).getTime() : null;
  return (
    streams.find((s) => {
      if (!sameMatch(s.teams, [game.away, game.home])) return false;
      if (start === null || !s.startsAt) return false;
      return Math.abs(new Date(s.startsAt).getTime() - start) < STREAM_WINDOW_MS;
    }) ?? null
  );
}

const STREAM_WINDOW_MS = 6 * 3_600_000;

/** Same two teams within a few hours (either time unknown counts as near). */
function near(a: string | null, b: string | null) {
  if (!a || !b) return true;
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) < STREAM_WINDOW_MS;
}

export function buildGames(
  snap: Pick<HomeSnapshot, "edges" | "positions" | "teams"> & { streams?: GameStream[]; scores?: GameScore[] }
): Game[] {
  const games = new Map<string, Game>();
  const ensure = (event: string, league: string, startsAt: string | null, home?: string, away?: string) => {
    const key = gameKey(event);
    let game = games.get(key);
    if (!game) {
      const parts = splitEvent(event);
      game = {
        key,
        away: away || parts?.[0] || event,
        home: home || parts?.[1] || "",
        league,
        startsAt,
        favourites: [],
        edges: [],
        positions: [],
        stream: null,
        score: null
      };
      games.set(key, game);
    }
    if (!game.startsAt && startsAt) game.startsAt = startsAt;
    return game;
  };
  for (const e of snap.edges) ensure(e.event, e.league, e.startsAt, e.home, e.away).edges.push(e);
  for (const p of snap.positions) ensure(p.event, p.league, p.startsAt).positions.push(p);
  for (const t of snap.teams) {
    if (!t.opponent || !isActive(t)) continue;
    const team = cleanTeam(t.team);
    const [away, home] = t.homeAway === "away" ? [team, t.opponent] : [t.opponent, team];
    // Feeds spell teams differently ("Michigan" / "Michigan Wolverines"); match loosely.
    const game =
      [...games.values()].find((x) => sameMatch([x.away, x.home], [away, home])) ??
      ensure(`${away} at ${home}`, t.league, t.startTime, home, away);
    game.favourites.push(t);
    if (!game.startsAt) game.startsAt = t.startTime;
  }
  // Scores: on a game already listed, or a new row for any featured game in play.
  for (const sc of snap.scores ?? []) {
    const listed = [...games.values()].find((x) => !x.score && sameMatch([x.away, x.home], [sc.away, sc.home]) && near(x.startsAt, sc.startsAt));
    const game = listed ?? (sc.state === "in" && sc.featured ? ensure(`${sc.away} at ${sc.home}`, sc.league, sc.startsAt, sc.home, sc.away) : null);
    if (game) game.score = sc;
  }
  for (const game of games.values()) {
    game.edges.sort((a, b) => (b.ev ?? 0) - (a.ev ?? 0));
    game.stream = streamFor(game, snap.streams ?? []);
  }
  return [...games.values()].sort((a, b) => (a.startsAt ?? "~").localeCompare(b.startsAt ?? "~"));
}

/**
 * live: the sports feed says a favourite's game is on. started: past its start, probably still
 * being played (no feed covers it). awaiting: past its usual length with a bet still open.
 */
export type Phase = "live" | "started" | "awaiting" | "upcoming";

export function phaseOf(game: Game, now: number): Phase {
  if (game.score?.state === "in" || game.favourites.some((t) => t.state === "live")) return "live";
  if (game.score?.state === "post") return "awaiting";
  if (!game.startsAt) return "upcoming";
  const start = new Date(game.startsAt).getTime();
  if (start > now) return "upcoming";
  if (game.favourites.some((t) => t.state === "upcoming")) return "started";
  const hours = LEAGUE_HOURS[game.league] ?? 3;
  return now - start > (hours + 0.5) * 3_600_000 ? "awaiting" : "started";
}

/** Score as away/home: ESPN's scoreboard, else the favourite's feed. */
export function scoreOf(game: Game): { away: number; home: number } | null {
  const board = game.score?.score;
  if (board) {
    // Our away/home can be the other way round from ESPN's.
    return sameTeam(game.home, game.score!.home) ? board : { away: board.home, home: board.away };
  }
  const fav = game.favourites.find((t) => t.score);
  if (!fav?.score) return null;
  const favIsHome = sameTeam(game.home, cleanTeam(fav.team));
  return favIsHome ? { home: fav.score.team, away: fav.score.opponent } : { home: fav.score.opponent, away: fav.score.team };
}

export function riding(game: Game, real?: boolean) {
  return game.positions.filter((p) => real === undefined || p.real === real).reduce((sum, p) => sum + (p.cost ?? 0), 0);
}

export function expected(game: Game) {
  return game.positions.reduce((sum, p) => sum + (p.expectedPnl ?? 0), 0);
}

const COLLEGE = /^NCAA/;

/**
 * Short club name for tight spaces: "Portland Trail Blazers" → "Trail Blazers". College names
 * are the school ("Michigan State", "North Carolina") and are never shortened.
 */
export function nickname(team: string, league?: string) {
  const t = cleanTeam(team);
  if (league && COLLEGE.test(league)) return t;
  const words = t.split(/\s+/);
  if (words.length <= 1) return t;
  const two = words.slice(-2).join(" ");
  if (["Trail Blazers", "Red Sox", "White Sox", "Blue Jackets", "Golden Knights", "Maple Leafs", "Red Wings"].includes(two)) return two;
  return words.length === 2 && words[1].length <= 3 ? t : words[words.length - 1];
}
