import { trackedTeams } from "@/config/tracked-teams";
import { addDays, fetchJson, formatCompactDate } from "@/lib/sports/fetch-utils";
import { chooseLiveOrNext, inferBroadcastKind, matchTeamAlias, normalizeBroadcasts } from "@/lib/sports/source-helpers";
import type { BroadcastInfo, SourceCandidate, SourceSnapshot } from "@/lib/sports/types";

interface EspnScoreboardResponse {
  events?: EspnEvent[];
}

interface EspnEvent {
  date?: string;
  competitions?: EspnCompetition[];
  status?: {
    type?: {
      state?: string;
      completed?: boolean;
    };
  };
}

interface EspnCompetition {
  date?: string;
  status?: {
    type?: {
      state?: string;
      completed?: boolean;
    };
  };
  competitors?: Array<{
    homeAway?: "home" | "away";
    score?: string;
    team?: {
      displayName?: string;
      shortDisplayName?: string;
      name?: string;
    };
  }>;
  broadcasts?: Array<{
    names?: string[];
  }>;
  geoBroadcasts?: Array<{
    media?: {
      shortName?: string;
    };
  }>;
}

export async function fetchEspnFallbackSnapshot(now = new Date()): Promise<SourceSnapshot> {
  const sports = [
    "basketball/nba",
    "basketball/mens-college-basketball",
    "hockey/mens-college-hockey"
  ] as const;

  const relevantTeams = trackedTeams.filter((team) => sports.includes(team.espnSportPath as (typeof sports)[number]));
  const requests = sports.flatMap((sportPath) =>
    Array.from({ length: 8 }, (_, offset) => {
      const targetDate = addDays(now, offset);
      return fetchJson<EspnScoreboardResponse>(
        `https://site.api.espn.com/apis/site/v2/sports/${sportPath}/scoreboard?dates=${formatCompactDate(targetDate)}`
      ).then((data) => ({ sportPath, data }));
    })
  );

  const responses = await Promise.all(requests);
  const candidateMap = new Map<string, SourceCandidate[]>();
  for (const team of relevantTeams) {
    candidateMap.set(team.teamKey, []);
  }

  for (const response of responses) {
    const teamsForSport = relevantTeams.filter((team) => team.espnSportPath === response.sportPath);

    for (const event of response.data.events ?? []) {
      for (const team of teamsForSport) {
        const candidate = toEspnCandidate(event, team.teamKey, team);

        if (candidate) {
          candidateMap.get(team.teamKey)?.push(candidate);
        }
      }
    }
  }

  return {
    source: "espn",
    stale: false,
    candidates: Object.fromEntries(
      Array.from(candidateMap.entries()).map(([teamKey, candidates]) => [
        teamKey,
        chooseLiveOrNext(candidates, now) ?? null
      ])
    )
  };
}

function toEspnCandidate(
  event: EspnEvent,
  teamKey: SourceCandidate["teamKey"],
  team: (typeof trackedTeams)[number]
) {
  const competition = event.competitions?.[0];
  const tracked = competition?.competitors?.find((competitor) =>
    matchTeamAlias(
      team,
      competitor.team?.displayName ?? competitor.team?.shortDisplayName ?? competitor.team?.name
    )
  );
  const opponent = competition?.competitors?.find((competitor) => competitor !== tracked);
  const state = mapEspnState(competition?.status?.type?.state, competition?.status?.type?.completed);

  if (!competition || !tracked || !opponent || !state) {
    return null;
  }

  return {
    teamKey,
    state,
    opponent:
      opponent.team?.displayName ?? opponent.team?.shortDisplayName ?? opponent.team?.name ?? null,
    homeAway: tracked.homeAway ?? null,
    startTime: competition.date ?? event.date ?? null,
    score: state === "live"
      ? {
          team: Number(tracked.score ?? 0),
          opponent: Number(opponent.score ?? 0)
        }
      : null,
    broadcasts: normalizeBroadcasts(toEspnBroadcasts(competition)),
    scoreSource: "espn",
    scheduleSource: "espn",
    broadcastSource: "espn"
  } satisfies SourceCandidate;
}

function toEspnBroadcasts(competition: EspnCompetition): BroadcastInfo[] {
  const broadcastNames = [
    ...(competition.broadcasts ?? []).flatMap((broadcast) => broadcast.names ?? []),
    ...(competition.geoBroadcasts ?? []).map((broadcast) => broadcast.media?.shortName ?? "")
  ].filter(Boolean);

  return broadcastNames.map((name) => ({
    name,
    kind: inferBroadcastKind(name),
    market: "national"
  }));
}

function mapEspnState(state?: string, completed?: boolean) {
  if (completed) {
    return null;
  }

  if (state === "in") {
    return "live" as const;
  }

  if (state === "pre") {
    return "upcoming" as const;
  }

  return null;
}
