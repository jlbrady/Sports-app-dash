import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import LiveTvRoundedIcon from "@mui/icons-material/LiveTvRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import SyncAltRoundedIcon from "@mui/icons-material/SyncAltRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { Avatar, Box, Chip, Divider, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";

import { trackedTeamMap } from "@/config/tracked-teams";
import type { DashboardTeam, SeasonResult, TeamSeasonContext } from "@/lib/sports/types";

const gameTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

const resultDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric"
});

const leagueLabels = {
  MLB: "MLB",
  NBA: "NBA",
  NHL: "NHL",
  NCAAF: "NCAA Football",
  NCAAMB: "NCAA Basketball",
  NCAAH: "NCAA Hockey"
} as const;

const stateLabels = {
  live: "Live",
  upcoming: "Next Up",
  "season-complete": "Idle",
  "source-error": "Needs Attention"
} as const;

export function TeamCard({ team }: { team: DashboardTeam }) {
  const teamConfig = trackedTeamMap.get(team.teamKey);

  if (!teamConfig) {
    return null;
  }

  const stateTone = getStateTone(team);
  const signalValue = getSignalValue(team);
  const opponentLabel = getOpponentLabel(team);
  const detailLabel = getDetailLabel(team);
  const sourceLine = `${team.sources.score.toUpperCase()} score / ${team.sources.schedule.toUpperCase()} schedule / ${team.sources.broadcast.toUpperCase()} watch`;
  const broadcastLabels = team.broadcasts.map((broadcast) =>
    broadcast.kind === "streaming" ? `${broadcast.name} Stream` : broadcast.name
  );
  // "Cached feed" is only honest when some data is actually being shown; a team whose
  // provider failed with nothing to serve is a feed issue, not a cached snapshot.
  const feedLabel =
    team.sourceStatus === "fresh"
      ? "Fresh feed"
      : team.state === "source-error" && !team.opponent
        ? "Feed issue"
        : "Cached feed";

  return (
    <Paper
      sx={{
        borderRadius: "24px",
        display: "grid",
        gap: 2,
        overflow: "hidden",
        p: 2.5,
        position: "relative",
        background: `linear-gradient(180deg, ${alpha(teamConfig.primaryColor, 0.12)} 0%, #ffffff 44%, #ffffff 100%)`
      }}
    >
      <Box
        sx={{
          background: `linear-gradient(90deg, ${alpha(teamConfig.accentColor, 0.96)}, transparent)`,
          height: 4,
          left: 0,
          position: "absolute",
          right: 0,
          top: 0
        }}
      />

      <Stack direction="row" justifyContent="space-between" spacing={1.5}>
        <Stack alignItems="center" direction="row" spacing={1.5}>
          <Avatar
            alt={teamConfig.displayName}
            src={teamConfig.logoUrl}
            sx={{
              bgcolor: alpha(teamConfig.accentColor, 0.12),
              border: `1px solid ${alpha(teamConfig.accentColor, 0.22)}`,
              borderRadius: "12px",
              color: "text.primary",
              fontFamily: "var(--font-mono)",
              fontSize: "0.9rem",
              fontWeight: 600,
              height: 52,
              p: 1,
              width: 52
            }}
            variant="rounded"
          >
            {getTeamInitials(teamConfig.shortName)}
          </Avatar>

          <Box>
            <Typography color="text.secondary" variant="overline">
              {leagueLabels[team.league]}
            </Typography>
            <Typography component="h3" sx={{ lineHeight: 1.1 }} variant="h6">
              {teamConfig.shortName}
            </Typography>
            <Typography color="text.secondary" sx={{ fontSize: "0.82rem" }}>
              {teamConfig.displayName}
            </Typography>
          </Box>
        </Stack>

        <Stack alignItems="flex-end" spacing={1}>
          <Chip
            label={stateLabels[team.state]}
            size="small"
            sx={{
              backgroundColor: alpha(stateTone.main, 0.18),
              borderColor: alpha(stateTone.main, 0.36),
              color: stateTone.contrast
            }}
            variant="outlined"
          />
          <Chip
            icon={team.sourceStatus === "fresh" ? <SensorsRoundedIcon /> : <WarningAmberRoundedIcon />}
            label={feedLabel}
            size="small"
            sx={{
              color: "text.secondary",
              "& .MuiChip-icon": {
                color: team.sourceStatus === "fresh" ? "success.main" : "warning.main"
              }
            }}
            variant="outlined"
          />
        </Stack>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: {
            xs: "1fr",
            sm: "minmax(0, 1.2fr) minmax(220px, 0.8fr)"
          }
        }}
      >
        <Paper
          sx={{
            borderRadius: "8px",
            p: 2,
            backgroundColor: alpha("#3a4a60", 0.04)
          }}
        >
          <Typography color="text.secondary" variant="overline">
            Matchup
          </Typography>
          <Typography sx={{ mt: 0.75 }} variant="h5">
            {opponentLabel}
          </Typography>
          <Typography color="text.secondary" sx={{ lineHeight: 1.65, mt: 1.25 }} variant="body2">
            {detailLabel}
          </Typography>
        </Paper>

        <Paper
          sx={{
            borderRadius: "8px",
            display: "grid",
            gap: 1.5,
            p: 2,
            backgroundColor: alpha("#3a4a60", 0.05)
          }}
        >
          <Stack alignItems="center" direction="row" justifyContent="space-between">
            <Typography color="text.secondary" variant="overline">
              Scoreboard
            </Typography>
            <Typography
              sx={{
                color: alpha(teamConfig.accentColor, 0.92),
                fontFamily: "var(--font-mono)"
              }}
              variant="caption"
            >
              {team.state === "live" ? "LIVE" : "STANDBY"}
            </Typography>
          </Stack>

          {team.score ? (
            <Stack alignItems="baseline" direction="row" justifyContent="space-between">
              <Box>
                <Typography color="text.secondary" variant="caption">
                  {teamConfig.shortName}
                </Typography>
                <Typography sx={{ fontFamily: "var(--font-mono)", lineHeight: 1 }} variant="h3">
                  {team.score.team}
                </Typography>
              </Box>
              <Typography color="text.secondary" sx={{ fontFamily: "var(--font-mono)" }} variant="h5">
                -
              </Typography>
              <Box sx={{ textAlign: "right" }}>
                <Typography color="text.secondary" variant="caption">
                  Opponent
                </Typography>
                <Typography sx={{ fontFamily: "var(--font-mono)", lineHeight: 1 }} variant="h3">
                  {team.score.opponent}
                </Typography>
              </Box>
            </Stack>
          ) : (
            <Typography color="text.secondary" sx={{ minHeight: 52 }} variant="body2">
              Live scoring appears here automatically once the game starts.
            </Typography>
          )}
        </Paper>
      </Box>

      {team.seasonContext ? (
        <SeasonContextPanel context={team.seasonContext} accentColor={teamConfig.accentColor} />
      ) : null}

      <Divider />

      <Stack spacing={1.25}>
        <TelemetryRow
          icon={<AccessTimeRoundedIcon fontSize="small" />}
          label="Clock"
          value={formatGameTime(team.startTime) ?? "Schedule pending"}
        />
        <TelemetryRow
          icon={<LiveTvRoundedIcon fontSize="small" />}
          label="Watch"
          value={broadcastLabels.length > 0 ? broadcastLabels.join(" | ") : "Broadcast assignment pending"}
        />
        <TelemetryRow
          icon={<SyncAltRoundedIcon fontSize="small" />}
          label="Source mix"
          value={sourceLine}
        />
      </Stack>

      <Box>
        <Stack alignItems="center" direction="row" justifyContent="space-between" sx={{ mb: 0.9 }}>
          <Typography color="text.secondary" variant="caption">
            Signal confidence
          </Typography>
          <Typography sx={{ fontFamily: "var(--font-mono)" }} variant="caption">
            {signalValue}%
          </Typography>
        </Stack>
        <LinearProgress
          aria-label="Signal confidence"
          aria-valuetext={`${signalValue} percent`}
          sx={{
            "& .MuiLinearProgress-bar": {
              backgroundImage: `linear-gradient(90deg, ${alpha(stateTone.main, 0.82)}, ${stateTone.main})`
            }
          }}
          value={signalValue}
          variant="determinate"
        />
      </Box>
    </Paper>
  );
}

function TelemetryRow({
  icon,
  label,
  value
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Stack alignItems="flex-start" direction="row" spacing={1.25}>
      <Box
        sx={{
          color: "primary.main",
          display: "grid",
          flexShrink: 0,
          placeItems: "center",
          pt: 0.25
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography color="text.secondary" variant="caption">
          {label}
        </Typography>
        <Typography sx={{ lineHeight: 1.55 }} variant="body2">
          {value}
        </Typography>
      </Box>
    </Stack>
  );
}

/**
 * Season-level context (record, ranking, standing, last result) is optional and partial:
 * every field is rendered only when the source actually supplied it, and the whole panel
 * disappears when nothing is known. Nothing here is derived or guessed locally.
 */
function SeasonContextPanel({
  accentColor,
  context
}: {
  accentColor: string;
  context: TeamSeasonContext;
}) {
  const rankingLabel = context.ranking
    ? `${context.ranking}${context.rankingSource ? ` ${context.rankingSource}` : ""}`
    : null;
  const conferenceLabel = context.conferenceRecord
    ? `${context.conferenceRecord} ${context.conference ?? "conference"}`
    : null;
  const chips = [rankingLabel, context.record, conferenceLabel].filter(
    (label): label is string => Boolean(label)
  );
  const lastResult = context.lastResult;
  const resultDate = lastResult ? formatResultDate(lastResult.date) : null;

  if (chips.length === 0 && !context.standing && !lastResult) {
    return null;
  }

  return (
    <Paper sx={{ backgroundColor: alpha("#3a4a60", 0.04), borderRadius: "8px", p: 2 }} variant="outlined">
      <Typography color="text.secondary" variant="overline">
        Season context
      </Typography>

      {chips.length > 0 || context.standing ? (
        <Stack alignItems="center" direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1, mt: 1 }}>
          {chips.map((label, index) => (
            <Chip
              key={`${index}-${label}`}
              label={label}
              size="small"
              sx={{
                borderColor: alpha(accentColor, 0.34),
                color: index === 0 ? accentColor : "text.primary",
                fontFamily: "var(--font-mono)"
              }}
              variant="outlined"
            />
          ))}
          {context.standing ? (
            <Typography color="text.secondary" variant="caption">
              {context.standing}
            </Typography>
          ) : null}
        </Stack>
      ) : null}

      {lastResult ? (
        <Typography sx={{ lineHeight: 1.6, mt: 1.25 }} variant="body2">
          <Box component="span" sx={{ color: "text.secondary" }}>
            Last result:{" "}
          </Box>
          <Box component="span" sx={{ fontFamily: "var(--font-mono)" }}>
            {formatResult(lastResult)}
          </Box>
          {resultDate ? (
            <Box component="span" sx={{ color: "text.secondary" }}>
              {" "}
              · {resultDate}
            </Box>
          ) : null}
        </Typography>
      ) : null}
    </Paper>
  );
}

function formatResult(result: SeasonResult) {
  const prefix = result.homeAway === "away" ? "at" : "vs";

  return `${result.outcome} ${result.teamScore}-${result.opponentScore} ${prefix} ${result.opponent}`;
}

/** "Sat, Nov 21, 7:30 PM ET", or `null` for a missing or unparseable time (never throws). */
function formatGameTime(startTime: string | null | undefined) {
  if (!startTime) {
    return null;
  }
  const parsed = new Date(startTime);

  return Number.isNaN(parsed.getTime()) ? null : `${gameTimeFormatter.format(parsed)} ET`;
}

function formatResultDate(date: string) {
  const parsed = new Date(date);

  return Number.isNaN(parsed.getTime()) ? null : resultDateFormatter.format(parsed);
}

function getStateTone(team: DashboardTeam) {
  if (team.state === "live") {
    return {
      contrast: "#2f6b50",
      main: "#1f7a4d"
    };
  }

  if (team.state === "upcoming") {
    return {
      contrast: "#8a5a1a",
      main: "#a86512"
    };
  }

  if (team.state === "source-error") {
    return {
      contrast: "#8c3a44",
      main: "#b3363a"
    };
  }

  return {
    contrast: "#42597a",
    main: "#8296b5"
  };
}

function getSignalValue(team: DashboardTeam) {
  if (team.state === "live") {
    return team.sourceStatus === "fresh" ? 100 : 74;
  }

  if (team.state === "upcoming") {
    return team.sourceStatus === "fresh" ? 90 : 66;
  }

  if (team.state === "source-error") {
    return 28;
  }

  return team.sourceStatus === "fresh" ? 72 : 56;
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

function getOpponentLabel(team: DashboardTeam) {
  if (team.state === "source-error") {
    return "Feed temporarily unavailable";
  }

  if (team.state === "season-complete") {
    return "No upcoming game";
  }

  if (!team.opponent) {
    return "Opponent pending";
  }

  const prefix = team.homeAway === "away" ? "at" : "vs";
  return `${prefix} ${team.opponent}`;
}

function getDetailLabel(team: DashboardTeam) {
  if (team.state === "live" && team.score) {
    return `Current score: ${team.score.team}-${team.score.opponent}. Watch and source panels stay in sync during the live window.`;
  }

  const startLabel = formatGameTime(team.startTime);
  if (team.state === "upcoming" && startLabel) {
    return `Next scheduled window opens ${startLabel}.`;
  }

  if (team.state === "season-complete") {
    return "Nothing is scheduled inside the next seven days. That is expected in the offseason or on a bye week, and this card fills in as soon as the next game is published.";
  }

  return "One or more upstream providers missed the latest snapshot. Cached data stays visible until the next healthy refresh.";
}
