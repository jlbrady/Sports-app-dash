export type TeamKey =
  | "yankees"
  | "mets"
  | "michigan-basketball"
  | "michigan-hockey"
  | "knicks"
  | "nets"
  | "rangers"
  | "islanders"
  | "devils"
  | "red-sox"
  | "celtics"
  | "bruins";

export type DashboardLeague = "MLB" | "NBA" | "NHL" | "NCAAMB" | "NCAAH";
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
}

export interface ScoreInfo {
  team: number;
  opponent: number;
}

export interface SourceCandidate {
  teamKey: TeamKey;
  state: CandidateState;
  opponent: string | null;
  homeAway: HomeAway;
  startTime: string | null;
  score: ScoreInfo | null;
  broadcasts: BroadcastInfo[];
  scoreSource?: ScoreSource;
  scheduleSource?: ScheduleSource;
  broadcastSource?: BroadcastSource;
  statusText?: string | null;
}

export interface SourceSnapshot {
  source: string;
  stale: boolean;
  candidates: Partial<Record<TeamKey, SourceCandidate | null>>;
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
}

export interface ManualBroadcastOverride {
  teamKey: TeamKey;
  date?: string;
  opponentIncludes?: string;
  broadcasts: BroadcastInfo[];
}
