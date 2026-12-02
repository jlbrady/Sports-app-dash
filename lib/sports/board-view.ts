import type { DashboardLeague, DashboardTeam, SeasonResult } from "@/lib/sports/types";

/** Pure view helpers for the board (no React): times in Eastern, day groups, results. */

const ZONE = "America/New_York";

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  hour: "numeric",
  minute: "2-digit"
});
const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});
const dayLabelFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  weekday: "long",
  month: "short",
  day: "numeric"
});
const shortDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  month: "short",
  day: "numeric"
});

export const LEAGUE_LABELS: Record<DashboardLeague, string> = {
  MLB: "MLB",
  NBA: "NBA",
  NHL: "NHL",
  NFL: "NFL",
  NCAAF: "NCAA Football",
  NCAAMB: "NCAA Basketball",
  NCAAH: "NCAA Hockey"
};

export function parseTime(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatTime(value: string | null | undefined): string | null {
  const parsed = parseTime(value);
  return parsed ? `${timeFormatter.format(parsed)} ET` : null;
}

export function formatShortDate(value: string | null | undefined): string | null {
  const parsed = parseTime(value);
  return parsed ? shortDateFormatter.format(parsed) : null;
}

/** "Today", "Tomorrow" or "Friday, Dec 5", in Eastern time. */
export function dayLabel(value: Date, now: Date): string {
  const key = dayKeyFormatter.format(value);
  const today = dayKeyFormatter.format(now);
  if (key === today) {
    return "Today";
  }
  if (key === nextCalendarDay(today)) {
    return "Tomorrow";
  }
  return dayLabelFormatter.format(value);
}

/** The Eastern calendar day after "YYYY-MM-DD" (DST-safe: calendar math, not +24 h). */
function nextCalendarDay(key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return next.toISOString().slice(0, 10);
}

/** "in 3 h 20 min", "in 2 days", "now" (for a featured upcoming game). */
export function countdown(value: Date, now: Date): string {
  const minutes = Math.round((value.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) {
    return "starting now";
  }
  if (minutes < 60) {
    return `in ${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;
  }
  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? "" : "s"}`;
}

export function matchupLabel(team: Pick<DashboardTeam, "homeAway" | "opponent">): string {
  if (!team.opponent) {
    return "Opponent TBA";
  }
  return `${team.homeAway === "away" ? "at" : "vs"} ${team.opponent}`;
}

export function formatResult(result: SeasonResult): string {
  const prefix = result.homeAway === "away" ? "at" : "vs";
  return `${result.outcome} ${result.teamScore}-${result.opponentScore} ${prefix} ${result.opponent}`;
}

export interface ScheduleDay {
  label: string;
  teams: DashboardTeam[];
}

/** Live and upcoming games grouped by Eastern day, earliest first; live games lead "Today". */
export function scheduleDays(teams: DashboardTeam[], now: Date): ScheduleDay[] {
  const games = teams
    .filter((team) => team.state === "live" || team.state === "upcoming")
    .map((team) => ({ team, start: parseTime(team.startTime) }))
    .sort((a, b) => {
      if (a.team.state !== b.team.state) {
        return a.team.state === "live" ? -1 : 1;
      }
      return (a.start?.getTime() ?? Infinity) - (b.start?.getTime() ?? Infinity);
    });
  const days: ScheduleDay[] = [];
  for (const { team, start } of games) {
    const label = team.state === "live" ? "Today" : start ? dayLabel(start, now) : "Date to be announced";
    const day = days.find((d) => d.label === label);
    if (day) {
      day.teams.push(team);
    } else {
      days.push({ label, teams: [team] });
    }
  }
  return days;
}

/** The game to feature at the top: a live game, else the next one to start. */
export function featuredGame(teams: DashboardTeam[]): DashboardTeam | null {
  const live = teams.find((team) => team.state === "live");
  if (live) {
    return live;
  }
  return (
    teams
      .filter((team) => team.state === "upcoming" && parseTime(team.startTime))
      .sort((a, b) => parseTime(a.startTime)!.getTime() - parseTime(b.startTime)!.getTime())[0] ??
    null
  );
}

export function getTeamInitials(shortName: string) {
  const words = shortName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return "—";
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return words
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
