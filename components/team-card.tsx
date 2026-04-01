import { trackedTeamMap } from "@/config/tracked-teams";
import type { DashboardTeam } from "@/lib/sports/types";

const gameTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

const leagueLabels = {
  MLB: "MLB",
  NBA: "NBA",
  NHL: "NHL",
  NCAAMB: "NCAA Basketball",
  NCAAH: "NCAA Hockey"
} as const;

const stateLabels = {
  live: "Live",
  upcoming: "Next Game",
  "season-complete": "Idle",
  "source-error": "Delayed"
} as const;

export function TeamCard({ team }: { team: DashboardTeam }) {
  const teamConfig = trackedTeamMap.get(team.teamKey);

  if (!teamConfig) {
    return null;
  }

  const opponentLabel = getOpponentLabel(team);
  const detailLabel = getDetailLabel(team);
  const broadcastLabels = team.broadcasts.map((broadcast) => ({
    ...broadcast,
    label: broadcast.kind === "streaming" ? `${broadcast.name} Stream` : broadcast.name
  }));

  return (
    <article
      className="group relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.045] p-5 shadow-[0_24px_70px_rgba(3,9,22,0.36)] backdrop-blur-xl transition-transform duration-300 hover:-translate-y-1"
      style={{
        backgroundImage: `linear-gradient(145deg, ${withOpacity(teamConfig.primaryColor, 0.24)} 0%, rgba(9, 17, 31, 0.84) 48%, rgba(7, 12, 22, 0.96) 100%)`
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          backgroundImage: `linear-gradient(90deg, transparent, ${withOpacity(teamConfig.accentColor, 0.72)}, transparent)`
        }}
      />

      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/15 bg-black/15 p-2"
            style={{
              boxShadow: `inset 0 0 0 1px ${withOpacity(teamConfig.accentColor, 0.1)}`
            }}
          >
            <img
              alt={`${teamConfig.displayName} logo`}
              className="h-full w-full object-contain"
              src={teamConfig.logoUrl}
            />
          </div>

          <div className="min-w-0">
            <p className="text-[0.7rem] font-medium uppercase tracking-[0.32em] text-white/60">
              {leagueLabels[team.league]}
            </p>
            <h2 className="truncate font-[family-name:var(--font-heading)] text-2xl text-white">
              {teamConfig.shortName}
            </h2>
          </div>
        </div>

        <StatusBadge state={team.state} accentColor={teamConfig.accentColor} />
      </div>

      <div className="mt-7">
        <p className="text-sm uppercase tracking-[0.24em] text-white/55">{stateLabels[team.state]}</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-white">{opponentLabel}</p>
        <p className="mt-3 text-sm leading-6 text-white/70">{detailLabel}</p>
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.26em] text-white/45">Watch</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {broadcastLabels.length > 0 ? (
              broadcastLabels.map((broadcast) => (
                <span
                  key={`${team.teamKey}-${broadcast.name}-${broadcast.kind}`}
                  className="inline-flex items-center rounded-full border border-white/15 bg-black/20 px-3 py-1 text-xs font-medium text-white/85"
                >
                  {broadcast.label}
                </span>
              ))
            ) : (
              <span className="inline-flex items-center rounded-full border border-dashed border-white/15 px-3 py-1 text-xs text-white/55">
                Broadcast TBD
              </span>
            )}
          </div>
        </div>

        <div className="text-right">
          <p className="text-xs uppercase tracking-[0.26em] text-white/45">Sources</p>
          <p className="mt-2 text-xs leading-5 text-white/65">
            {team.sources.score.toUpperCase()} score
            <br />
            {team.sources.schedule.toUpperCase()} schedule
            <br />
            {team.sources.broadcast.toUpperCase()} watch
          </p>
        </div>
      </div>

      {team.sourceStatus === "stale" ? (
        <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-3 py-2 text-xs text-amber-100/85">
          Using cached data while one or more providers catch up.
        </div>
      ) : null}
    </article>
  );
}

function StatusBadge({
  state,
  accentColor
}: {
  state: DashboardTeam["state"];
  accentColor: string;
}) {
  const isLive = state === "live";

  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em]"
      style={{
        borderColor: withOpacity(accentColor, isLive ? 0.7 : 0.26),
        backgroundColor: withOpacity(accentColor, isLive ? 0.18 : 0.1),
        color: "#ffffff"
      }}
    >
      {isLive ? <span className="live-dot" /> : null}
      {stateLabels[state]}
    </span>
  );
}

function getOpponentLabel(team: DashboardTeam) {
  if (team.state === "source-error") {
    return "Feed temporarily unavailable";
  }

  if (team.state === "season-complete") {
    return "No game in the next 7 days";
  }

  if (!team.opponent) {
    return "Opponent pending";
  }

  const prefix = team.homeAway === "away" ? "at" : "vs";
  return `${prefix} ${team.opponent}`;
}

function getDetailLabel(team: DashboardTeam) {
  if (team.state === "live" && team.score) {
    return `${team.score.team} - ${team.score.opponent} right now`;
  }

  if (team.state === "upcoming" && team.startTime) {
    return `${gameTimeFormatter.format(new Date(team.startTime))} ET`;
  }

  if (team.state === "season-complete") {
    return "Nothing scheduled inside the current seven-day window.";
  }

  if (team.state === "source-error") {
    return "We could not reconcile a current game snapshot from the configured providers.";
  }

  if (team.startTime) {
    return `${gameTimeFormatter.format(new Date(team.startTime))} ET`;
  }

  return "Schedule details are still loading.";
}

function withOpacity(hex: string, opacity: number) {
  const value = hex.replace("#", "");

  if (value.length !== 6) {
    return hex;
  }

  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}
