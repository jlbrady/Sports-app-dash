/**
 * Game streams listed on ppv.st (owner request 2026-12-06), for a "▶ ppv.st" chip beside the
 * channel chips. Server-only. ppv.st is an unofficial free-stream site, not a licensed
 * broadcaster; it is offered as a link only, opened in a new tab without a referrer.
 *
 * The list is the public JSON its own page loads, read at most once per CACHE_MS. Any failure
 * (blocked, slow, changed shape) just means no stream chips; it never affects the page.
 */
import { fetchJson } from "@/lib/sports/fetch-utils";

import { splitEvent } from "./format";

const LIST_URL = "https://api.ppv.st/api/streams";
const PAGE_URL = "https://ppv.st/live/";
const CACHE_MS = 5 * 60_000;
const TIMEOUT_MS = 4_000;

export interface GameStream {
  title: string;
  /** The two teams, in the list's order (it doesn't say which is home). */
  teams: [string, string];
  /** ISO times; null when the list gives none. */
  startsAt: string | null;
  endsAt: string | null;
  url: string;
  /**
   * The list's embeddable player for the game (a third-party host that allows framing; ppv.st's
   * own pages do not), for the in-page overlay. Null when absent or not a plain https URL.
   */
  embedUrl?: string | null;
}

interface RawStream {
  name?: unknown;
  uri_name?: unknown;
  starts_at?: unknown;
  ends_at?: unknown;
  always_live?: unknown;
  iframe?: unknown;
}

/** Real games only: 24/7 channels and one-off shows have no two teams to match. */
export function parseStreams(payload: unknown): GameStream[] {
  const categories = (payload as { streams?: unknown })?.streams;
  if (!Array.isArray(categories)) return [];
  const out: GameStream[] = [];
  for (const category of categories) {
    const streams = (category as { streams?: unknown })?.streams;
    if (!Array.isArray(streams)) continue;
    for (const raw of streams as RawStream[]) {
      if (raw.always_live === 1 || raw.always_live === true) continue;
      if (typeof raw.name !== "string" || typeof raw.uri_name !== "string") continue;
      // Paths look like "nba/2026-12-06/wsh-ny"; anything else is not a link we build.
      if (!/^[a-z0-9][a-z0-9/_-]*$/i.test(raw.uri_name)) continue;
      const teams = splitEvent(raw.name);
      if (!teams) continue;
      const time = (value: unknown) => (typeof value === "number" && value > 0 ? new Date(value * 1000).toISOString() : null);
      out.push({
        title: raw.name,
        teams,
        startsAt: time(raw.starts_at),
        endsAt: time(raw.ends_at),
        url: `${PAGE_URL}${raw.uri_name}`,
        embedUrl: embedFrom(raw.iframe)
      });
    }
  }
  return out;
}

/** Only an absolute https URL with no credentials is ever framed. */
export function embedFrom(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
}

let cache: { at: number; streams: GameStream[] } | null = null;

export async function getGameStreams(): Promise<GameStream[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.streams;
  try {
    const streams = parseStreams(await fetchJson<unknown>(LIST_URL, TIMEOUT_MS));
    cache = { at: Date.now(), streams };
    return streams;
  } catch {
    // Keep the last good list for one more window rather than hammering a failing host.
    cache = { at: Date.now(), streams: cache?.streams ?? [] };
    return cache.streams;
  }
}
