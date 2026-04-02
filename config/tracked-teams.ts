import type {
  BroadcastSource,
  DashboardLeague,
  ScheduleSource,
  ScoreSource,
  TeamKey
} from "@/lib/sports/types";

export interface TrackedTeam {
  teamKey: TeamKey;
  displayName: string;
  shortName: string;
  league: DashboardLeague;
  order: number;
  leagueTeamId?: number;
  leagueAbbreviation?: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  aliases: string[];
  scheduleUrl?: string;
  espnSportPath?: string;
  defaultSources: {
    score: ScoreSource;
    schedule: ScheduleSource;
    broadcast: BroadcastSource;
  };
}

export const trackedTeams = [
  {
    teamKey: "yankees",
    displayName: "New York Yankees",
    shortName: "Yankees",
    league: "MLB",
    order: 0,
    leagueTeamId: 147,
    logoUrl: "https://www.mlbstatic.com/team-logos/147.svg",
    primaryColor: "#132448",
    accentColor: "#e6e8ec",
    aliases: ["new york yankees", "yankees", "ny yankees"],
    espnSportPath: "baseball/mlb",
    defaultSources: {
      score: "mlb",
      schedule: "mlb",
      broadcast: "mlb"
    }
  },
  {
    teamKey: "mets",
    displayName: "New York Mets",
    shortName: "Mets",
    league: "MLB",
    order: 1,
    leagueTeamId: 121,
    logoUrl: "https://www.mlbstatic.com/team-logos/121.svg",
    primaryColor: "#002d72",
    accentColor: "#ff5910",
    aliases: ["new york mets", "mets", "ny mets"],
    espnSportPath: "baseball/mlb",
    defaultSources: {
      score: "mlb",
      schedule: "mlb",
      broadcast: "mlb"
    }
  },
  {
    teamKey: "michigan-basketball",
    displayName: "Michigan Basketball",
    shortName: "Michigan MBB",
    league: "NCAAMB",
    order: 2,
    logoUrl: "https://mgoblue.com/images/logos/site/site.png",
    primaryColor: "#00274c",
    accentColor: "#ffcb05",
    aliases: ["michigan", "michigan wolverines", "wolverines"],
    scheduleUrl: "https://mgoblue.com/sports/mbball/schedule",
    espnSportPath: "basketball/mens-college-basketball",
    defaultSources: {
      score: "ncaa",
      schedule: "mgoblue",
      broadcast: "mgoblue"
    }
  },
  {
    teamKey: "michigan-hockey",
    displayName: "Michigan Hockey",
    shortName: "Michigan Hockey",
    league: "NCAAH",
    order: 3,
    logoUrl: "https://mgoblue.com/images/logos/site/site.png",
    primaryColor: "#0a2c56",
    accentColor: "#ffcb05",
    aliases: ["michigan", "michigan wolverines", "wolverines"],
    scheduleUrl: "https://mgoblue.com/sports/mens-ice-hockey/schedule",
    espnSportPath: "hockey/mens-college-hockey",
    defaultSources: {
      score: "ncaa",
      schedule: "mgoblue",
      broadcast: "mgoblue"
    }
  },
  {
    teamKey: "knicks",
    displayName: "New York Knicks",
    shortName: "Knicks",
    league: "NBA",
    order: 4,
    leagueTeamId: 1610612752,
    logoUrl: "https://cdn.nba.com/logos/nba/1610612752/global/L/logo.svg",
    primaryColor: "#1d428a",
    accentColor: "#f58426",
    aliases: ["new york knicks", "knicks", "ny knicks"],
    scheduleUrl: "https://www.nba.com/knicks/schedule",
    espnSportPath: "basketball/nba",
    defaultSources: {
      score: "nba",
      schedule: "nba",
      broadcast: "nba"
    }
  },
  {
    teamKey: "nets",
    displayName: "Brooklyn Nets",
    shortName: "Nets",
    league: "NBA",
    order: 5,
    leagueTeamId: 1610612751,
    logoUrl: "https://cdn.nba.com/logos/nba/1610612751/global/L/logo.svg",
    primaryColor: "#0f1116",
    accentColor: "#ffffff",
    aliases: ["brooklyn nets", "nets"],
    scheduleUrl: "https://www.nba.com/nets/schedule",
    espnSportPath: "basketball/nba",
    defaultSources: {
      score: "nba",
      schedule: "nba",
      broadcast: "nba"
    }
  },
  {
    teamKey: "rangers",
    displayName: "New York Rangers",
    shortName: "Rangers",
    league: "NHL",
    order: 6,
    leagueAbbreviation: "NYR",
    logoUrl: "https://assets.nhle.com/logos/nhl/svg/NYR_light.svg",
    primaryColor: "#0038a8",
    accentColor: "#ce1126",
    aliases: ["new york rangers", "rangers", "ny rangers"],
    espnSportPath: "hockey/nhl",
    defaultSources: {
      score: "nhl",
      schedule: "nhl",
      broadcast: "nhl"
    }
  },
  {
    teamKey: "islanders",
    displayName: "New York Islanders",
    shortName: "Islanders",
    league: "NHL",
    order: 7,
    leagueAbbreviation: "NYI",
    logoUrl: "https://assets.nhle.com/logos/nhl/svg/NYI_light.svg",
    primaryColor: "#00539b",
    accentColor: "#f47d30",
    aliases: ["new york islanders", "islanders", "nyi"],
    espnSportPath: "hockey/nhl",
    defaultSources: {
      score: "nhl",
      schedule: "nhl",
      broadcast: "nhl"
    }
  },
  {
    teamKey: "devils",
    displayName: "New Jersey Devils",
    shortName: "Devils",
    league: "NHL",
    order: 8,
    leagueAbbreviation: "NJD",
    logoUrl: "https://assets.nhle.com/logos/nhl/svg/NJD_light.svg",
    primaryColor: "#ce1126",
    accentColor: "#111111",
    aliases: ["new jersey devils", "devils", "nj devils"],
    espnSportPath: "hockey/nhl",
    defaultSources: {
      score: "nhl",
      schedule: "nhl",
      broadcast: "nhl"
    }
  },
  {
    teamKey: "red-sox",
    displayName: "Boston Red Sox",
    shortName: "Red Sox",
    league: "MLB",
    order: 9,
    leagueTeamId: 111,
    logoUrl: "https://www.mlbstatic.com/team-logos/111.svg",
    primaryColor: "#bd3039",
    accentColor: "#0d2b56",
    aliases: ["boston red sox", "red sox", "sox"],
    espnSportPath: "baseball/mlb",
    defaultSources: {
      score: "mlb",
      schedule: "mlb",
      broadcast: "mlb"
    }
  },
  {
    teamKey: "celtics",
    displayName: "Boston Celtics",
    shortName: "Celtics",
    league: "NBA",
    order: 10,
    leagueTeamId: 1610612738,
    logoUrl: "https://cdn.nba.com/logos/nba/1610612738/global/L/logo.svg",
    primaryColor: "#007a33",
    accentColor: "#ba9653",
    aliases: ["boston celtics", "celtics"],
    scheduleUrl: "https://www.nba.com/celtics/schedule",
    espnSportPath: "basketball/nba",
    defaultSources: {
      score: "nba",
      schedule: "nba",
      broadcast: "nba"
    }
  },
  {
    teamKey: "bruins",
    displayName: "Boston Bruins",
    shortName: "Bruins",
    league: "NHL",
    order: 11,
    leagueAbbreviation: "BOS",
    logoUrl: "https://assets.nhle.com/logos/nhl/svg/BOS_light.svg",
    primaryColor: "#ffb81c",
    accentColor: "#111111",
    aliases: ["boston bruins", "bruins"],
    espnSportPath: "hockey/nhl",
    defaultSources: {
      score: "nhl",
      schedule: "nhl",
      broadcast: "nhl"
    }
  }
] satisfies TrackedTeam[];

export const defaultDashboardTeamKeys: TeamKey[] = [
  "yankees",
  "michigan-basketball",
  "michigan-hockey",
  "knicks",
  "rangers",
  "red-sox",
  "celtics",
  "bruins"
];

export const trackedTeamMap = new Map(trackedTeams.map((team) => [team.teamKey, team]));
