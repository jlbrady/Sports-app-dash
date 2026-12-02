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
  espnTeamId?: number;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  aliases: string[];
  scheduleUrl?: string;
  espnSportPath?: string;
  /**
   * The team's regional network, which carries its games unless a national network has them
   * exclusively. Shown as the "usual channel" when no source lists the team's own feed.
   */
  regionalNetwork?: string;
  defaultSources: {
    score: ScoreSource;
    schedule: ScheduleSource;
    broadcast: BroadcastSource;
  };
}

function nflTeam(
  teamKey: "jets" | "giants" | "patriots",
  displayName: string,
  shortName: string,
  order: number,
  espnTeamId: number,
  abbreviation: string,
  primaryColor: string,
  accentColor: string,
  aliases: string[]
): TrackedTeam {
  // NFL games air on CBS/FOX/NBC/ESPN/Prime/Netflix (no regional network), all listed by ESPN.
  return {
    teamKey,
    displayName,
    shortName,
    league: "NFL",
    order,
    espnTeamId,
    leagueAbbreviation: abbreviation.toUpperCase(),
    logoUrl: `https://a.espncdn.com/i/teamlogos/nfl/500/${abbreviation}.png`,
    primaryColor,
    accentColor,
    aliases,
    espnSportPath: "football/nfl",
    defaultSources: { score: "espn", schedule: "espn", broadcast: "espn" }
  };
}

export const trackedTeams = [
  {
    teamKey: "yankees",
    regionalNetwork: "YES",
    displayName: "New York Yankees",
    shortName: "Yankees",
    league: "MLB",
    order: 0,
    leagueTeamId: 147,
    logoUrl: "https://www.mlbstatic.com/team-logos/147.svg",
    primaryColor: "#132448",
    accentColor: "#e6e8ec",
    aliases: ["new york yankees", "yankees", "ny yankees"],
    espnTeamId: 10,
    espnSportPath: "baseball/mlb",
    defaultSources: {
      score: "mlb",
      schedule: "mlb",
      broadcast: "mlb"
    }
  },
  {
    teamKey: "michigan-football",
    displayName: "Michigan Wolverines",
    shortName: "Michigan Football",
    league: "NCAAF",
    order: 1,
    espnTeamId: 130,
    logoUrl: "https://a.espncdn.com/i/teamlogos/ncaa/500/130.png",
    primaryColor: "#00274c",
    accentColor: "#ffcb05",
    aliases: ["michigan", "michigan wolverines", "wolverines", "michigan football"],
    scheduleUrl: "https://mgoblue.com/sports/football/schedule",
    espnSportPath: "football/college-football",
    defaultSources: {
      score: "espn",
      schedule: "mgoblue",
      broadcast: "mgoblue"
    }
  },
  {
    teamKey: "michigan-basketball",
    displayName: "Michigan Basketball",
    shortName: "Michigan MBB",
    league: "NCAAMB",
    order: 2,
    espnTeamId: 130,
    logoUrl: "https://a.espncdn.com/i/teamlogos/ncaa/500/130.png",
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
    espnTeamId: 130,
    logoUrl: "https://a.espncdn.com/i/teamlogos/ncaa/500/130.png",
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
    regionalNetwork: "MSG",
    displayName: "New York Knicks",
    shortName: "Knicks",
    league: "NBA",
    order: 4,
    espnTeamId: 18,
    leagueTeamId: 1610612752,
    logoUrl: "https://a.espncdn.com/i/teamlogos/nba/500/ny.png",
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
    teamKey: "rangers",
    regionalNetwork: "MSG",
    displayName: "New York Rangers",
    shortName: "Rangers",
    league: "NHL",
    order: 5,
    espnTeamId: 13,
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
    teamKey: "red-sox",
    regionalNetwork: "NESN",
    displayName: "Boston Red Sox",
    shortName: "Red Sox",
    league: "MLB",
    order: 6,
    espnTeamId: 2,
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
    regionalNetwork: "NBC Sports Boston",
    displayName: "Boston Celtics",
    shortName: "Celtics",
    league: "NBA",
    order: 7,
    espnTeamId: 2,
    leagueTeamId: 1610612738,
    logoUrl: "https://a.espncdn.com/i/teamlogos/nba/500/bos.png",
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
    regionalNetwork: "NESN",
    displayName: "Boston Bruins",
    shortName: "Bruins",
    league: "NHL",
    order: 8,
    espnTeamId: 1,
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
  },
  nflTeam("jets", "New York Jets", "Jets", 9, 20, "nyj", "#125740", "#ffffff", [
    "new york jets",
    "jets",
    "ny jets"
  ]),
  nflTeam("giants", "New York Giants", "Giants", 10, 19, "nyg", "#0b2265", "#a71930", [
    "new york giants",
    "giants",
    "ny giants"
  ]),
  nflTeam("patriots", "New England Patriots", "Patriots", 11, 17, "ne", "#002244", "#c60c30", [
    "new england patriots",
    "patriots",
    "pats"
  ])
] satisfies TrackedTeam[];

export const trackedTeamMap = new Map(trackedTeams.map((team) => [team.teamKey, team]));
