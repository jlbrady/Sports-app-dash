import type { BroadcastInfo, DashboardLeague } from "@/lib/sports/types";

/**
 * Where to stream a listed channel. Pure lookup, no network: each channel name maps to the
 * official app or site that streams it (a login with the provider may be needed). Unknown
 * names get no link rather than a guess.
 */
export interface WatchLink {
  label: string;
  url: string;
}

interface Rule {
  test: RegExp;
  label: string;
  url: string;
}

// Order matters: the first match wins (e.g. "ESPN+" before "ESPN", "NBC Sports Boston" before "NBC").
const RULES: Rule[] = [
  { test: /espn\+|espn plus/i, label: "ESPN+", url: "https://plus.espn.com/" },
  { test: /\b(espn|espn2|espnu|espnews|abc|sec ?network|secn|acc ?network|accn|longhorn)\b/i, label: "ESPN app", url: "https://www.espn.com/watch/" },
  { test: /nbc sports boston|nbcsb/i, label: "NBC Sports Boston", url: "https://www.nbcsportsboston.com/live/" },
  { test: /nbc sports (bay area|california)|nbcsba|nbcsca/i, label: "NBC Sports CA", url: "https://www.nbcsportsbayarea.com/live/" },
  { test: /peacock|\bnbc\b|nbcsn/i, label: "Peacock", url: "https://www.peacocktv.com/sports" },
  { test: /big ten network|\bbtn\b(?!\+)/i, label: "BTN (Fox One)", url: "https://www.foxsports.com/live/btn" },
  { test: /b1g\+|btn\+|big ten plus/i, label: "B1G+", url: "https://www.bigtenplus.com/" },
  { test: /\bfox\b|\bfs1\b|\bfs2\b/i, label: "FOX Sports", url: "https://www.foxsports.com/live" },
  { test: /paramount\+/i, label: "Paramount+", url: "https://www.paramountplus.com/live-tv/" },
  { test: /\bcbs\b|cbssn|cbs sports network/i, label: "CBS Sports", url: "https://www.cbssports.com/watch/live" },
  { test: /\btnt\b|\btbs\b|trutv|tru tv|\bmax\b|hbo max/i, label: "HBO Max", url: "https://www.hbomax.com/sports" },
  { test: /prime video|amazon/i, label: "Prime Video", url: "https://www.amazon.com/primevideo" },
  { test: /apple tv|\bmls\b season pass/i, label: "Apple TV", url: "https://tv.apple.com/" },
  { test: /netflix/i, label: "Netflix", url: "https://www.netflix.com/" },
  { test: /youtube/i, label: "YouTube", url: "https://www.youtube.com/" },
  { test: /\bmsg\b|msg ?go|msgsn|msg sportsnet|msg2/i, label: "MSG+ / Gotham Sports", url: "https://www.msgplus.tv/" },
  { test: /\byes\b|yes network/i, label: "YES / Gotham Sports", url: "https://www.yesnetwork.com/" },
  { test: /nesn/i, label: "NESN 360", url: "https://nesn.com/watch/" },
  { test: /sportsnet|\bsn1?\b|\bsn ?now\b/i, label: "Sportsnet+ (Canada)", url: "https://watch.sportsnet.ca/" },
  { test: /\btsn\b/i, label: "TSN+ (Canada)", url: "https://www.tsn.ca/live" },
  { test: /\btva\b/i, label: "TVA Sports (Canada)", url: "https://www.tvasports.ca/" },
  { test: /nfl network|nfl\+|\bnfln\b/i, label: "NFL+", url: "https://www.nfl.com/plus/" },
  { test: /nba tv|league pass/i, label: "NBA League Pass", url: "https://www.nba.com/watch/league-pass-stream" },
  { test: /nhl network|nhl\.tv/i, label: "NHL.tv", url: "https://www.nhl.com/tv" },
  { test: /mlb network|mlb\.tv/i, label: "MLB.tv", url: "https://www.mlb.com/tv" }
];

export function watchLink(name: string): WatchLink | null {
  const rule = RULES.find((r) => r.test.test(name));
  return rule ? { label: rule.label, url: rule.url } : null;
}

/** The out-of-market league package, for games with no listed channel. */
export function leaguePackage(league: DashboardLeague): WatchLink | null {
  switch (league) {
    case "NBA":
      return { label: "NBA League Pass", url: "https://www.nba.com/watch/league-pass-stream" };
    case "NHL":
      return { label: "ESPN+ (NHL Power Play)", url: "https://plus.espn.com/nhl" };
    case "MLB":
      return { label: "MLB.tv", url: "https://www.mlb.com/tv" };
    case "NFL":
      return { label: "NFL Sunday Ticket", url: "https://tv.youtube.com/nfl-sunday-ticket/" };
    default:
      return null;
  }
}

/** One entry per channel: the channel as listed and its stream link (null when unknown). */
export function watchOptions(broadcasts: BroadcastInfo[]) {
  return broadcasts.map((broadcast) => ({ broadcast, link: watchLink(broadcast.name) }));
}
