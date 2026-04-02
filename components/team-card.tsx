import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import DragIndicatorRoundedIcon from "@mui/icons-material/DragIndicatorRounded";
import LiveTvRoundedIcon from "@mui/icons-material/LiveTvRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import SyncAltRoundedIcon from "@mui/icons-material/SyncAltRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { Avatar, Box, Chip, Divider, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";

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

  return (
    <Paper
      sx={{
        borderRadius: 6,
        display: "grid",
        gap: 2,
        isolation: "isolate",
        overflow: "visible",
        p: 2.5,
        position: "relative",
        background: `linear-gradient(180deg, ${alpha(teamConfig.primaryColor, 0.4)} 0%, ${alpha("#08111f", 0.96)} 62%, ${alpha("#050b14", 0.98)} 100%)`
      }}
    >
      <Box
        sx={{
          background: `linear-gradient(90deg, ${alpha(teamConfig.accentColor, 0.96)}, transparent)`,
          borderTopLeftRadius: "inherit",
          borderTopRightRadius: "inherit",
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
            src={teamConfig.logoUrl}
            sx={{
              bgcolor: alpha(teamConfig.accentColor, 0.12),
              border: `1px solid ${alpha(teamConfig.accentColor, 0.22)}`,
              borderRadius: 3,
              height: 52,
              p: 1,
              width: 52
            }}
            variant="rounded"
          />

          <Box>
            <Typography color="text.secondary" variant="overline">
              {leagueLabels[team.league]}
            </Typography>
            <Typography sx={{ lineHeight: 1.2 }} variant="h6">
              {teamConfig.shortName}
            </Typography>
            <Typography color="text.secondary" sx={{ fontSize: "0.82rem" }}>
              {teamConfig.displayName}
            </Typography>
          </Box>

          <Stack
            alignItems="center"
            direction="row"
            spacing={0.35}
            sx={{ color: alpha("#f4f7ff", 0.42), display: { xs: "none", sm: "inline-flex" } }}
          >
            <DragIndicatorRoundedIcon fontSize="small" />
            <Typography color="inherit" variant="caption">
              Drag
            </Typography>
          </Stack>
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
            label={team.sourceStatus === "fresh" ? "Fresh feed" : "Cached feed"}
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
            borderRadius: 4,
            p: 2,
            backgroundColor: alpha("#07111f", 0.7)
          }}
        >
          <Typography color="text.secondary" variant="overline">
            Matchup
          </Typography>
          <Typography sx={{ lineHeight: 1.12, mt: 0.75 }} variant="h5">
            {opponentLabel}
          </Typography>
          <Typography color="text.secondary" sx={{ lineHeight: 1.65, mt: 1.25 }} variant="body2">
            {detailLabel}
          </Typography>
        </Paper>

        <Paper
          sx={{
            borderRadius: 4,
            display: "grid",
            gap: 1.5,
            p: 2,
            backgroundColor: alpha("#06101d", 0.88)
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
                <Typography sx={{ fontFamily: "var(--font-mono)", lineHeight: 1.08 }} variant="h3">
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
                <Typography sx={{ fontFamily: "var(--font-mono)", lineHeight: 1.08 }} variant="h3">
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

      <Divider />

      <Stack spacing={1.25}>
        <TelemetryRow
          icon={<AccessTimeRoundedIcon fontSize="small" />}
          label="Clock"
          value={team.startTime ? `${gameTimeFormatter.format(new Date(team.startTime))} ET` : "Schedule pending"}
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

function getStateTone(team: DashboardTeam) {
  if (team.state === "live") {
    return {
      contrast: "#dfffee",
      main: "#3dd68c"
    };
  }

  if (team.state === "upcoming") {
    return {
      contrast: "#fff1dc",
      main: "#ffb454"
    };
  }

  if (team.state === "source-error") {
    return {
      contrast: "#ffe4e8",
      main: "#ff6b7a"
    };
  }

  return {
    contrast: "#dbe7ff",
    main: "#7296d1"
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

function getOpponentLabel(team: DashboardTeam) {
  if (team.state === "source-error") {
    return "Feed temporarily unavailable";
  }

  if (team.state === "season-complete") {
    return "No game in the next seven days";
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

  if (team.state === "upcoming" && team.startTime) {
    return `Next scheduled window opens ${gameTimeFormatter.format(new Date(team.startTime))} ET.`;
  }

  if (team.state === "season-complete") {
    return "Nothing is scheduled inside the current seven-day watch window.";
  }

  return "One or more upstream providers missed the latest snapshot. Cached data stays visible until the next healthy refresh.";
}
