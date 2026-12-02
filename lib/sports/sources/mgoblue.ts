import { trackedTeams } from "@/config/tracked-teams";
import { fetchText, toIsoFromLocalText } from "@/lib/sports/fetch-utils";
import { chooseLiveOrNext, inferBroadcastKind, normalizeBroadcasts } from "@/lib/sports/source-helpers";
import { cleanLine, htmlToLines, stripRecordNoise } from "@/lib/sports/text-utils";
import type { GameOutcome, HomeAway, SourceCandidate, SourceSnapshot } from "@/lib/sports/types";
import { load } from "cheerio";

const TOURNAMENT_LABELS = new Set([
  "Game Info",
  "Recap",
  "Photos",
  "Box Score",
  "PDF Boxscore",
  "Big Ten",
  "Tickets and Promotions",
  "Add To Calendar",
  "List View Table View not selected",
  "Text Only"
]);

const MGOBLUE_TIMEOUT_MS = 12_000;

export async function fetchMgoBlueSnapshot(now = new Date()): Promise<SourceSnapshot> {
  const collegeTeams = trackedTeams.filter((team) => team.scheduleUrl && team.league.startsWith("NCAA"));
  let parsedCount = 0;

  const entries = await Promise.all(
    collegeTeams.map(async (team) => {
      // mgoblue.com is slow at times (5 s timeouts left Michigan cards on a cached feed).
      const html = await fetchText(team.scheduleUrl!, MGOBLUE_TIMEOUT_MS);
      const parsedGames = parseMgoBlueGames(html, now);
      const domCandidates = extractMgoBlueDomCandidates(html, team.teamKey, now);
      const candidates =
        domCandidates.length > 0
          ? domCandidates
          : team.league === "NCAAF"
            ? extractMgoBlueFootballCandidates(html, team.teamKey, now)
            : extractMgoBlueCandidates(html, team.teamKey, now);
      parsedCount += parsedGames.length || candidates.length;

      return [team.teamKey, chooseLiveOrNext(candidates, now) ?? null] as const;
    })
  );

  return {
    source: "mgoblue",
    stale: false,
    parsedCount,
    candidates: Object.fromEntries(entries)
  };
}

export interface MgoBlueGame {
  opponent: string;
  homeAway: HomeAway;
  /** Exact kickoff instant when the page publishes a time; otherwise null. */
  startTime: string | null;
  /** Eastern calendar date (YYYY-MM-DD), always present. */
  scheduledDate: string;
  broadcast: string | null;
  location: string | null;
  result: { outcome: GameOutcome; teamScore: number; opponentScore: number } | null;
}

/**
 * Primary MGoBlue parser.
 *
 * The SIDEARM-powered pages are minified, so text-line parsing is unreliable; the game
 * cards expose stable `data-test-id` hooks instead. These hooks are shared by the
 * football, basketball and hockey schedule pages.
 */
export function parseMgoBlueGames(html: string, now = new Date()): MgoBlueGame[] {
  let $: ReturnType<typeof load>;

  try {
    $ = load(html);
  } catch {
    return [];
  }

  const games: MgoBlueGame[] = [];

  $('[data-test-id="s-game-card-standard__root"]').each((_, element) => {
    const card = $(element);
    const opponent = stripRecordNoise(card.find('[data-test-id$="team-opponent-link"]').first().text());

    if (!opponent) {
      return;
    }

    const schedule = parseMgoBlueSchedule(
      [
        card.find('[data-test-id$="header-game-date-details"]').first().text(),
        card.find('[data-test-id$="header-game-date"]').first().text(),
        card.find('[data-test-id$="header-game-time"]').first().text()
      ].join(" "),
      now
    );

    if (!schedule) {
      return;
    }

    const stamp = cleanLine(card.find('[data-test-id="s-stamp__root"]').first().text()).toLowerCase();
    const tvText = cleanLine(card.find('[data-test-id$="header-tv-and-radio"]').first().text());
    const locationText = cleanLine(
      card.find('[data-test-id$="facility-and-location__standard-location-details"]').first().text()
    );

    games.push({
      opponent,
      homeAway: stamp === "at" ? "away" : stamp === "neutral" ? "neutral" : "home",
      startTime: schedule.startTime,
      scheduledDate: schedule.scheduledDate,
      broadcast: /TV:\s*([^|]+)/i.exec(tvText)?.[1]?.trim() ?? null,
      location: locationText || null,
      result: parseMgoBlueResult(
        cleanLine(card.find('[data-test-id$="header-game-team-score"]').first().text())
      )
    });
  });

  return games;
}

export function extractMgoBlueDomCandidates(
  html: string,
  teamKey: SourceCandidate["teamKey"],
  now = new Date()
) {
  const inProgressGraceMs = 3 * 60 * 60 * 1000;

  return parseMgoBlueGames(html, now)
    .filter((game) => !game.result)
    .filter((game) => {
      const windowStart = easternDateKey(new Date(now.getTime() - 3 * 60 * 60 * 1000));
      const windowEnd = easternDateKey(new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000));

      if (game.scheduledDate < windowStart || game.scheduledDate > windowEnd) {
        return false;
      }

      if (!game.startTime) {
        return true;
      }

      const start = new Date(game.startTime).getTime();

      return start >= now.getTime() - inProgressGraceMs;
    })
    .map(
      (game) =>
        ({
          teamKey,
          state: "upcoming",
          opponent: game.opponent,
          homeAway: game.homeAway,
          startTime: game.startTime,
          score: null,
          broadcasts: normalizeBroadcasts(
            game.broadcast
              ? [
                  {
                    name: game.broadcast,
                    kind: inferBroadcastKind(game.broadcast),
                    market: "national" as const
                  }
                ]
              : []
          ),
          scheduleSource: "mgoblue",
          broadcastSource: game.broadcast ? "mgoblue" : undefined,
          statusText: game.location
        }) satisfies SourceCandidate
    );
}

function easternDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function parseMgoBlueSchedule(value: string, now: Date) {
  const date = /([A-Z][a-z]{2})\s+(\d{1,2})/.exec(value);

  if (!date) {
    return null;
  }

  const year = inferSeasonYear(date[1], Number(date[2]), now);
  const monthIndex = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec"
  ].indexOf(date[1].slice(0, 3));
  const scheduledDate = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(
    Number(date[2])
  ).padStart(2, "0")}`;
  const time = /(\d{1,2}):(\d{2})\s*([AP]M)/i.exec(value);
  const normalizedTime = time
    ? `${time[1]}:${time[2]} ${time[3].toUpperCase()} ET`
    : /\bnoon\b/i.test(value)
      ? "12:00 PM ET"
      : null;

  if (!normalizedTime) {
    // Kickoff time not published yet (common pre-season): keep the date so the game can
    // still be shown as scheduled instead of dropping the team to "no game".
    return { startTime: null, scheduledDate };
  }

  return {
    startTime: toIsoFromLocalText(`${date[1]} ${date[2]}, ${year} ${normalizedTime}`),
    scheduledDate
  };
}

function parseMgoBlueResult(value: string): MgoBlueGame["result"] {
  const outcome = /^([WLT])\b/.exec(value)?.[1] as GameOutcome | undefined;
  const score = /(\d{1,3})-(\d{1,3})/.exec(value);

  if (!outcome || !score) {
    return null;
  }

  return {
    outcome,
    teamScore: Number(score[1]),
    opponentScore: Number(score[2])
  };
}

/**
 * The football schedule page renders a different markup shape from the basketball and
 * hockey pages: games are "Game Info" blocks of `vs|at`, opponent, location, optional
 * `TV:` line, optional `W,`/`L,` result, then `Mon D` / `(Sat)` / kickoff time.
 * Kept separate from the generic parser so a change in either layout cannot break the other.
 */
export function extractMgoBlueFootballCandidates(
  html: string,
  teamKey: SourceCandidate["teamKey"],
  now = new Date()
) {
  const lines = htmlToLines(html);
  const candidates: SourceCandidate[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index] !== "Game Info") {
      continue;
    }

    const homeAwayToken = lines[index + 1];

    if (homeAwayToken !== "vs" && homeAwayToken !== "at") {
      continue;
    }

    const nextBlockStart = lines.findIndex((line, offset) => offset > index && line === "Game Info");
    const blockEnd = nextBlockStart === -1 ? Math.min(lines.length, index + 32) : nextBlockStart;
    const block = lines.slice(index + 2, blockEnd);
    const opponent = stripRecordNoise(block[0] ?? null);
    const location = block.find((line) => /,\s*[A-Za-z.]{2,}$/.test(line)) ?? null;
    const broadcast = readFootballBroadcast(block);
    const result = readFootballResult(block);
    const kickoff = readFootballKickoff(block, now);

    if (!opponent || !kickoff) {
      continue;
    }

    const gameTime = new Date(kickoff).getTime();

    // Played games are season context (owned by the ESPN source), not the next window.
    const inProgressGraceMs = 3 * 60 * 60 * 1000;

    if (
      result ||
      gameTime < now.getTime() - inProgressGraceMs ||
      gameTime > now.getTime() + 7 * 24 * 60 * 60 * 1000
    ) {
      continue;
    }

    candidates.push({
      teamKey,
      state: "upcoming",
      opponent,
      homeAway: homeAwayToken === "at" ? "away" : "home",
      startTime: kickoff,
      score: null,
      broadcasts: normalizeBroadcasts(
        broadcast ? [{ name: broadcast, kind: inferBroadcastKind(broadcast), market: "national" }] : []
      ),
      scheduleSource: "mgoblue",
      broadcastSource: broadcast ? "mgoblue" : undefined,
      statusText: location
    } satisfies SourceCandidate);
  }

  return candidates;
}

function readFootballBroadcast(block: string[]) {
  for (const line of block) {
    const match = /^TV:\s*(.+)$/.exec(line);

    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return null;
}

function readFootballResult(block: string[]) {
  for (let index = 0; index < block.length; index += 1) {
    const match = /^([WLT]),$/.exec(block[index]);

    if (!match) {
      continue;
    }

    const score = /^(\d{1,3})-(\d{1,3})$/.exec(block[index + 1] ?? "");

    if (score) {
      return { outcome: match[1], teamScore: Number(score[1]), opponentScore: Number(score[2]) };
    }
  }

  return null;
}

function readFootballKickoff(block: string[], now: Date) {
  for (let index = 0; index < block.length; index += 1) {
    const date = /^([A-Z][a-z]{2}) (\d{1,2})$/.exec(block[index]);

    if (!date) {
      continue;
    }

    const time = normalizeKickoffTime(block[index + 2] ?? "");

    if (!time) {
      return null;
    }

    const year = inferSeasonYear(date[1], Number(date[2]), now);

    return toIsoFromLocalText(`${date[1]} ${date[2]}, ${year} ${time}`);
  }

  return null;
}

function normalizeKickoffTime(value: string) {
  const cleaned = cleanLine(value);

  if (/^noon$/i.test(cleaned)) {
    return "12:00 PM ET";
  }

  const match = /^(\d{1,2}):(\d{2})\s*([AP]M)(?:\s+(ET|CT|MT|PT))?$/i.exec(cleaned);

  if (!match) {
    return null;
  }

  return `${match[1]}:${match[2]} ${match[3].toUpperCase()} ${match[4]?.toUpperCase() ?? "ET"}`;
}

export function extractMgoBlueCandidates(
  html: string,
  teamKey: SourceCandidate["teamKey"],
  now = new Date()
) {
  const lines = htmlToLines(html);
  const candidates: SourceCandidate[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const combinedDate = parseCombinedDate(lines[index], now);
    const splitDate = combinedDate ? null : parseSplitDate(lines[index], lines[index + 1], now);

    if (!combinedDate && !splitDate) {
      continue;
    }

    const parsed = combinedDate ?? splitDate;

    if (!parsed?.iso) {
      continue;
    }

    const start = Math.max(0, index - 12);
    const context = lines.slice(start, index + (splitDate ? 3 : 2));
    const vsIndex = findLastIndex(context, (line) => line === "vs" || line === "at");
    const tvIndex = findLastIndex(context, (line) => line.startsWith("TV:"));
    const resultIndex = findLastIndex(context, (line) => /^(W|L|T),/i.test(line));
    const homeAway = vsIndex >= 0 ? (context[vsIndex] === "at" ? "away" : "home") : "neutral";
    const opponent = vsIndex >= 0 ? getOpponent(context, vsIndex) : null;
    const location =
      tvIndex > 0 ? getLocation(context, tvIndex, opponent) : getLocation(context, context.length - 1, opponent);
    const broadcast = tvIndex >= 0 ? context[tvIndex].replace(/^TV:\s*/i, "").trim() : null;
    const gameTime = new Date(parsed.iso).getTime();

    if (resultIndex >= 0 || gameTime > now.getTime() + 7 * 24 * 60 * 60 * 1000) {
      continue;
    }

    candidates.push({
      teamKey,
      state: "upcoming",
      opponent: stripRecordNoise(opponent),
      homeAway,
      startTime: parsed.iso,
      score: null,
      broadcasts: normalizeBroadcasts(
        broadcast
          ? [
              {
                name: broadcast,
                kind: inferBroadcastKind(broadcast),
                market: "national"
              }
            ]
          : []
      ),
      scheduleSource: "mgoblue",
      broadcastSource: broadcast ? "mgoblue" : undefined,
      statusText: location
    });
  }

  return candidates;
}

function parseCombinedDate(line: string, now: Date) {
  if (!/^[A-Z][a-z]{2}\s+\d{1,2}\([A-Za-z]{3}\)/.test(line)) {
    return null;
  }

  const match = /^([A-Z][a-z]{2})\s+(\d{1,2})\([A-Za-z]{3}\)\s+(.+)$/.exec(line);

  if (!match) {
    return null;
  }

  const [, month, day, time] = match;
  const year = inferSeasonYear(month, Number(day), now);
  const iso = toIsoFromLocalText(`${month} ${day}, ${year} ${time}`);

  return iso ? { iso } : null;
}

function parseSplitDate(first: string, second: string | undefined, now: Date) {
  if (!/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+[A-Z][a-z]+\s+\d{1,2}$/.test(first)) {
    return null;
  }

  const timeLine = second?.trim() ?? "";

  if (!/\d{1,2}:\d{2}\s+[AP]M(?:\s+(?:ET|CT|MT|PT))?/.test(timeLine)) {
    return null;
  }

  const parts = /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+([A-Z][a-z]+)\s+(\d{1,2})$/.exec(
    first
  );

  if (!parts) {
    return null;
  }

  const [, month, day] = parts;
  const year = inferSeasonYear(month.slice(0, 3), Number(day), now);
  const zone = /\b(ET|CT|MT|PT)\b/.exec(timeLine)?.[1] ?? "ET";
  const iso = toIsoFromLocalText(`${month} ${day}, ${year} ${timeLine}`, zone);

  return iso ? { iso } : null;
}

function inferSeasonYear(month: string, day: number, now: Date) {
  const monthIndex = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(
    month.slice(0, 3)
  );
  const currentYear = now.getFullYear();
  const candidate = new Date(currentYear, monthIndex, day);

  if (candidate.getTime() < now.getTime() - 180 * 24 * 60 * 60 * 1000) {
    return currentYear + 1;
  }

  if (candidate.getTime() > now.getTime() + 180 * 24 * 60 * 60 * 1000) {
    return currentYear - 1;
  }

  return currentYear;
}

function getOpponent(lines: string[], index: number) {
  for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
    const line = lines[cursor];

    if (!line || TOURNAMENT_LABELS.has(line) || line.startsWith("TV:")) {
      continue;
    }

    return line;
  }

  return null;
}

function getLocation(lines: string[], startIndex: number, opponent: string | null) {
  for (let cursor = startIndex - 1; cursor >= 0; cursor -= 1) {
    const line = lines[cursor];

    if (!line || line === opponent || line === "vs" || line === "at" || line.startsWith("TV:")) {
      continue;
    }

    if (TOURNAMENT_LABELS.has(line) || /^(W|L|T),/i.test(line)) {
      continue;
    }

    return line;
  }

  return null;
}

function findLastIndex(lines: string[], predicate: (line: string) => boolean) {
  for (let cursor = lines.length - 1; cursor >= 0; cursor -= 1) {
    if (predicate(lines[cursor])) {
      return cursor;
    }
  }

  return -1;
}
