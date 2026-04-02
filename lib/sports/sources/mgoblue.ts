import { trackedTeams } from "@/config/tracked-teams";
import { fetchText, toIsoFromLocalText } from "@/lib/sports/fetch-utils";
import { chooseLiveOrNext, inferBroadcastKind, normalizeBroadcasts } from "@/lib/sports/source-helpers";
import { htmlToLines, stripRecordNoise } from "@/lib/sports/text-utils";
import type { SourceCandidate, SourceSnapshot } from "@/lib/sports/types";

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

export async function fetchMgoBlueSnapshot(now = new Date()): Promise<SourceSnapshot> {
  const collegeTeams = trackedTeams.filter((team) => team.scheduleUrl && team.league.startsWith("NCAA"));

  const entries = await Promise.all(
    collegeTeams.map(async (team) => {
      const html = await fetchText(team.scheduleUrl!);
      const candidates = extractMgoBlueCandidates(html, team.teamKey, now);

      return [team.teamKey, chooseLiveOrNext(candidates, now) ?? null] as const;
    })
  );

  return {
    source: "mgoblue",
    stale: false,
    candidates: Object.fromEntries(entries)
  };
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
