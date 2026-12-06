/**
 * Invented data for checking the home page's layout on a local development server, where the
 * trading backend can't be reached (no access token). Served only by `next dev` with
 * ?sample=1 (see sampleAllowed in ./snapshot.ts), and labelled "Sample data" on screen.
 * Not a record of anything.
 */
import { withTeamDetails, type HomeEdge, type HomePosition, type HomeSnapshot, type HomeTeam } from "./snapshot";

const H = 3_600_000;
const M = 60_000;

function at(offsetMs: number) {
  return new Date(Date.now() + offsetMs).toISOString();
}

const EDGES: Omit<HomeEdge, "startsAt">[] = [
  { id: "e1", event: "Sacramento Kings at Phoenix Suns", home: "Phoenix Suns", away: "Sacramento Kings", league: "NBA", market: "Total", selection: "Over 222.5", book: "prophetx", price: 0.47, fair: 0.512, ev: 0.071 },
  { id: "e2", event: "Duke at North Carolina", home: "North Carolina", away: "Duke", league: "NCAAB", market: "Spread", selection: "North Carolina +3.5", book: "kalshi", price: 0.51, fair: 0.538, ev: 0.044 },
  { id: "e3", event: "Boston Bruins at New York Rangers", home: "New York Rangers", away: "Boston Bruins", league: "NHL", market: "Moneyline", selection: "Rangers", book: "novig", price: 0.55, fair: 0.571, ev: 0.031 },
  { id: "e4", event: "Denver Nuggets at Dallas Mavericks", home: "Dallas Mavericks", away: "Denver Nuggets", league: "NBA", market: "Spread", selection: "Nuggets −4.5", book: "kalshi", price: 0.49, fair: 0.507, ev: 0.024 },
  { id: "e5", event: "Purdue at Michigan", home: "Michigan", away: "Purdue", league: "NCAAB", market: "Total", selection: "Under 148.5", book: "prophetx", price: 0.5, fair: 0.515, ev: 0.019 },
  { id: "e6", event: "New York Knicks at Boston Celtics", home: "Boston Celtics", away: "New York Knicks", league: "NBA", market: "Moneyline", selection: "Knicks", book: "kalshi", price: 0.36, fair: 0.372, ev: 0.012 },
  { id: "e7", event: "Tampa Bay Lightning at Florida Panthers", home: "Florida Panthers", away: "Tampa Bay Lightning", league: "NHL", market: "Total", selection: "Over 6.5", book: "novig", price: 0.44, fair: 0.451, ev: 0.009 },
  { id: "e8", event: "Kansas at Baylor", home: "Baylor", away: "Kansas", league: "NCAAB", market: "Spread", selection: "Kansas −1.5", book: "kalshi", price: 0.52, fair: 0.529, ev: 0.004 }
];
const EDGE_STARTS = [2.2 * H, 3.1 * H, 1.4 * H, 4.6 * H, 26 * M, 5.5 * H, 2.9 * H, 6.2 * H];

type P = Omit<HomePosition, "startsAt" | "settledAt"> & { s: number; p: number; d?: number };
const POSITIONS: P[] = [
  { id: "p1", event: "Sacramento Kings at Phoenix Suns", league: "NBA", bet: "Over 222.5", venue: "prophetx", price: 0.47, cost: 9.87, expectedPnl: 0.7, state: "open", netPnl: null, real: true, s: 2.2 * H, p: -14 * M },
  { id: "p2", event: "Duke at North Carolina", league: "NCAAB", bet: "North Carolina +3.5", venue: "kalshi", price: 0.51, cost: 9.69, expectedPnl: 0.43, state: "open", netPnl: null, real: true, s: 3.1 * H, p: -41 * M },
  { id: "p3", event: "Michigan State at Indiana", league: "NCAAB", bet: "Michigan State −2.5", venue: "novig", price: 0.5, cost: 10, expectedPnl: 0.28, state: "open", netPnl: null, real: true, s: -35 * M, p: -3 * H },
  { id: "p4", event: "Utah Jazz at Portland Trail Blazers", league: "NBA", bet: "Under 229.5", venue: "prophetx", price: 0.48, cost: 9.6, expectedPnl: 0.36, state: "open", netPnl: null, real: true, s: -80 * M, p: -4 * H },
  { id: "p5", event: "Vegas Golden Knights at Seattle Kraken", league: "NHL", bet: "Kraken", venue: "kalshi", price: 0.45, cost: 9.9, expectedPnl: 0.33, state: "open", netPnl: null, real: true, s: 5 * H, p: -22 * M }
];
const SETTLED: P[] = [
  { id: "s1", event: "Chicago Bulls at Milwaukee Bucks", league: "NBA", bet: "Bulls +8.5", venue: "kalshi", price: 0.5, cost: 10, expectedPnl: 0.31, state: "won", netPnl: 9.6, real: true, s: -20 * H, p: -23 * H, d: -17 * H },
  { id: "s2", event: "Ohio State at Wisconsin", league: "NCAAB", bet: "Under 139.5", venue: "prophetx", price: 0.49, cost: 9.8, expectedPnl: 0.4, state: "lost", netPnl: -9.8, real: true, s: -19 * H, p: -21 * H, d: -16.5 * H },
  { id: "s3", event: "New Jersey Devils at Pittsburgh Penguins", league: "NHL", bet: "Devils", venue: "novig", price: 0.53, cost: 9.54, expectedPnl: 0.22, state: "won", netPnl: 8.14, real: true, s: -18 * H, p: -20 * H, d: -15 * H },
  { id: "s4", event: "Orlando Magic at Miami Heat", league: "NBA", bet: "Over 211.5", venue: "kalshi", price: 0.46, cost: 9.66, expectedPnl: 0.5, state: "lost", netPnl: -9.66, real: true, s: -17 * H, p: -19 * H, d: -14.4 * H },
  { id: "s5", event: "Arizona at UCLA", league: "NCAAB", bet: "UCLA +2.5", venue: "prophetx", price: 0.52, cost: 9.88, expectedPnl: 0.27, state: "won", netPnl: 8.93, real: true, s: -16 * H, p: -17 * H, d: -13.2 * H },
  { id: "s6", event: "Minnesota Wild at St. Louis Blues", league: "NHL", bet: "Under 5.5", venue: "kalshi", price: 0.51, cost: 9.69, expectedPnl: 0.19, state: "push", netPnl: 0, real: true, s: -40 * H, p: -42 * H, d: -37 * H },
  { id: "s7", event: "Golden State Warriors at LA Clippers", league: "NBA", bet: "Warriors", venue: "prophetx", price: 0.42, cost: 9.66, expectedPnl: 0.62, state: "won", netPnl: 13.1, real: true, s: -44 * H, p: -46 * H, d: -41 * H },
  { id: "s8", event: "Gonzaga at Saint Mary's", league: "NCAAB", bet: "Saint Mary's +4.5", venue: "kalshi", price: 0.5, cost: 10, expectedPnl: 0.35, state: "lost", netPnl: -10, real: true, s: -45 * H, p: -47 * H, d: -42.5 * H }
];

function toPosition({ s, d, ...rest }: P): HomePosition {
  return { ...rest, startsAt: at(s), settledAt: d === undefined ? null : at(d) };
}

type T = Omit<Parameters<typeof withTeamDetails>[0], "startTime" | "broadcasts"> & { watch: string[] };
const TEAMS: T[] = [
  { teamKey: "knicks", team: "New York Knicks", league: "NBA", opponent: "Boston Celtics", homeAway: "away", state: "upcoming", score: null, statusText: null, watch: ["ESPN", "MSG"], record: "16-8", standing: "2nd in Atlantic", ranking: null, url: null, form: ["W", "W", "L", "W", "W"] },
  { teamKey: "rangers", team: "New York Rangers", league: "NHL", opponent: "Boston Bruins", homeAway: "home", state: "live", score: { team: 2, opponent: 1 }, statusText: "2nd 08:14", watch: ["MSG", "ESPN+"], record: "15-9-2", standing: "3rd in Metropolitan", ranking: null, url: null, form: ["W", "L", "W", "W", "L"] },
  { teamKey: "michigan-basketball", team: "Michigan Basketball", league: "NCAAMB", opponent: "Purdue", homeAway: "home", state: "upcoming", score: null, statusText: null, watch: ["FOX"], record: "8-2", ranking: "#14 AP", standing: null, url: null, form: ["W", "W", "W", "L", "W"] },
  { teamKey: "michigan-hockey", team: "Michigan Hockey", league: "NCAAH", opponent: "Notre Dame", homeAway: "away", state: "upcoming", score: null, statusText: null, watch: ["B1G+"], record: "9-4-1", ranking: "#7", standing: null, url: null, form: ["W", "L", "W", "T", "W"] },
  { teamKey: "celtics", team: "Boston Celtics", league: "NBA", opponent: "New York Knicks", homeAway: "home", state: "upcoming", score: null, statusText: null, watch: ["ESPN", "NBC Sports Boston"], record: "17-7", standing: "1st in Atlantic", ranking: null, url: null, form: ["W", "W", "W", "L", "W"] },
  { teamKey: "bruins", team: "Boston Bruins", league: "NHL", opponent: "New York Rangers", homeAway: "away", state: "live", score: { team: 1, opponent: 2 }, statusText: "2nd 08:14", watch: ["NESN"], record: "13-11-3", standing: "5th in Atlantic", ranking: null, url: null, form: ["L", "L", "W", "L", "W"] },
  { teamKey: "michigan-football", team: "Michigan Wolverines", league: "NCAAF", opponent: "Texas", homeAway: "neutral", state: "upcoming", score: null, statusText: null, watch: ["ESPN"], record: "10-2", ranking: "#9 CFP", standing: null, url: null, form: ["W", "W", "L", "W", "W"] },
  { teamKey: "jets", team: "New York Jets", league: "NFL", opponent: "Miami Dolphins", homeAway: "home", state: "upcoming", score: null, statusText: null, watch: ["CBS"], record: "5-7", standing: "3rd in AFC East", ranking: null, url: null, form: ["L", "W", "L", "L", "W"] },
  { teamKey: "yankees", team: "New York Yankees", league: "MLB", opponent: null, homeAway: null, state: "season-complete", score: null, statusText: null, watch: [], record: "94-68", standing: "1st in AL East", ranking: null, url: null, form: [] },
  { teamKey: "red-sox", team: "Boston Red Sox", league: "MLB", opponent: null, homeAway: null, state: "season-complete", score: null, statusText: null, watch: [], record: "81-81", standing: "3rd in AL East", ranking: null, url: null, form: [] }
];
const TEAM_STARTS = [5.5 * H, -70 * M, 26 * M, 27 * H, 5.5 * H, -70 * M, 22 * 24 * H, 2 * 24 * H + 4 * H, NaN, NaN];

export function sampleSnapshot(): HomeSnapshot {
  return {
    source: "sample",
    generatedAt: new Date().toISOString(),
    problems: [],
    money: {
      armed: true,
      tradingActive: true,
      booksOn: ["kalshi", "novig", "prophetx"],
      todayPnl: 7.21,
      lossUsed: 19.46,
      lossLimit: 100,
      openPositions: 5,
      openCost: 49.06,
      openExpected: 2.1,
      netPnl: 23.84,
      executorOnline: true,
      venues: [
        { id: "kalshi", label: "Kalshi", state: "trading", stateLabel: "Real money", detail: "competes for each signal on price", balance: 131.42, open: 2, netPnl: 4.18 },
        { id: "novig", label: "Novig", state: "trading", stateLabel: "Real money", detail: "competes for each signal on price", balance: 58.9, open: 1, netPnl: 9.02 },
        { id: "prophetx", label: "ProphetX", state: "paused", stateLabel: "Paused", detail: "paused: rate limited, retrying in 4 s", balance: 96.15, open: 2, netPnl: 10.64 }
      ]
    },
    edges: EDGES.map((e, i) => ({ ...e, startsAt: at(EDGE_STARTS[i]) })),
    positions: POSITIONS.map(toPosition),
    settled: SETTLED.map(toPosition),
    system: {
      status: "warn",
      headline: "0 critical · 1 warnings",
      checks: [
        { label: "Runner", status: "ok", summary: "cycle 24 s, last 18 s ago" },
        { label: "Executor", status: "ok", summary: "online, heartbeat 2 s" },
        { label: "ProphetX prices", status: "warn", summary: "one 429 in the last hour" },
        { label: "Disk", status: "ok", summary: "31 GB free" }
      ]
    },
    boardGeneratedAt: new Date().toISOString(),
    // Invented stream links, pointing at ppv.st's home page rather than a made-up path.
    streams: [
      { title: "Boston Bruins vs. New York Rangers", teams: ["Boston Bruins", "New York Rangers"], startsAt: at(-70 * M), endsAt: at(110 * M), url: "https://ppv.st/", embedUrl: "https://example.com/" },
      { title: "Sacramento Kings at Phoenix Suns", teams: ["Sacramento Kings", "Phoenix Suns"], startsAt: at(5.5 * H), endsAt: at(8.5 * H), url: "https://ppv.st/" }
    ],
    // Invented scoreboard: an in-play game nobody bet on, and a score for a listed game.
    scores: [
      { league: "EPL", away: "Arsenal", home: "Tottenham Hotspur", startsAt: at(-50 * M), state: "in", detail: "HT", score: { away: 0, home: 1 }, featured: true },
      { league: "NBA", away: "Utah Jazz", home: "Portland Trail Blazers", startsAt: at(-80 * M), state: "in", detail: "8:42 - 3rd", score: { away: 71, home: 66 }, featured: true }
    ],
    teams: TEAMS.map(({ watch, ...team }, i): HomeTeam =>
      withTeamDetails({
        ...team,
        startTime: Number.isNaN(TEAM_STARTS[i]) ? null : at(TEAM_STARTS[i]),
        // The Knicks' MSG is the "usual channel" kind: assumed, not listed for this game.
        broadcasts: watch.map((name) => ({ name, inferred: team.teamKey === "knicks" && name === "MSG" }))
      })
    )
  };
}
