export type TeamKey =
  | "yankees"
  | "michigan-football"
  | "michigan-basketball"
  | "michigan-hockey"
  | "knicks"
  | "rangers"
  | "red-sox"
  | "celtics"
  | "bruins"
  | "jets"
  | "giants"
  | "patriots";

export type DashboardLeague = "MLB" | "NBA" | "NHL" | "NFL" | "NCAAF" | "NCAAMB" | "NCAAH";
export type DashboardState = "live" | "upcoming" | "season-complete" | "source-error";
export type CandidateState = "live" | "upcoming" | "final";
export type HomeAway = "home" | "away" | "neutral" | null;
export type BroadcastKind = "tv" | "streaming" | "other";
export type BroadcastMarket = "national" | "home" | "away";
export type ScoreSource = "mlb" | "nba" | "nhl" | "ncaa" | "espn";
export type ScheduleSource = "mlb" | "nba" | "nhl" | "mgoblue" | "espn";
export type BroadcastSource = "mlb" | "nba" | "nhl" | "mgoblue" | "espn" | "manual";

export interface BroadcastInfo {
  name: string;
  kind: BroadcastKind;
  market: BroadcastMarket;
  /** Not listed by any source: the team's regional network, its usual channel. */
  inferred?: boolean;
}

export interface ScoreInfo {
  team: number;
  opponent: number;
}

export type GameOutcome = "W" | "L" | "T";

/**
 * A completed game, used for season context (record support, recent form).
 * Scores are always from the tracked team's perspective.
 */
export interface SeasonResult {
  opponent: string;
  homeAway: HomeAway;
  teamScore: number;
  opponentScore: number;
  outcome: GameOutcome;
  date: string;
  neutralSite?: boolean;
}

/**
 * Optional season-level context that some sources provide (currently college football).
 * Every field is independently optional so a partial provider response still renders.
 */
export interface TeamSeasonContext {
  record: string | null;
  conferenceRecord?: string | null;
  ranking: string | null;
  rankingSource?: string | null;
  conference?: string | null;
  standing?: string | null;
  lastResult: SeasonResult | null;
  recentResults?: SeasonResult[];
}

export interface SourceCandidate {
  teamKey: TeamKey;
  state: CandidateState;
  opponent: string | null;
  homeAway: HomeAway;
  startTime: string | null;
  score: ScoreInfo | null;
  broadcasts: BroadcastInfo[];
  context?: TeamSeasonContext | null;
  scoreSource?: ScoreSource;
  scheduleSource?: ScheduleSource;
  broadcastSource?: BroadcastSource;
  statusText?: string | null;
  /** The game's public page (ESPN gamecast/box score), when a source knows it. */
  gameUrl?: string | null;
}

export interface SourceSnapshot {
  source: string;
  stale: boolean;
  candidates: Partial<Record<TeamKey, SourceCandidate | null>>;
  /** Season context (record, standing, recent results) even when no game is in the window. */
  contexts?: Partial<Record<TeamKey, TeamSeasonContext>>;
  error?: string;
  /**
   * Number of upstream records the adapter successfully parsed, independent of the
   * seven-day watch window. Lets feed health distinguish "source is broken" (0 parsed)
   * from "nothing scheduled right now".
   */
  parsedCount?: number;
}

export type SourceHealthStatus = "ok" | "degraded" | "error";

export interface SourceHealth {
  source: string;
  status: SourceHealthStatus;
  stale: boolean;
  parsedCount: number;
  candidateCount: number;
  error?: string;
}

export interface DashboardTeam {
  teamKey: TeamKey;
  displayName: string;
  league: DashboardLeague;
  state: DashboardState;
  opponent: string | null;
  homeAway: HomeAway;
  startTime: string | null;
  score: ScoreInfo | null;
  broadcasts: BroadcastInfo[];
  /** Public game page (ESPN gamecast/box score) for the card's game, if known. */
  gameUrl?: string | null;
  /** Live clock/period text from the score source ("Q3 4:12", "2nd 10:05"), if any. */
  statusText?: string | null;
  seasonContext?: TeamSeasonContext | null;
  sources: {
    score: ScoreSource;
    schedule: ScheduleSource;
    broadcast: BroadcastSource;
  };
  sourceStatus: "fresh" | "stale";
}

export interface DashboardPayload {
  generatedAt: string;
  teams: DashboardTeam[];
  sourceHealth: SourceHealth[];
}

export interface ManualBroadcastOverride {
  teamKey: TeamKey;
  date?: string;
  opponentIncludes?: string;
  broadcasts: BroadcastInfo[];
}
