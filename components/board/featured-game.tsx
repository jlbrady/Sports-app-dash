import FiberManualRecordRoundedIcon from "@mui/icons-material/FiberManualRecordRounded";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

import { TeamLogo } from "@/components/board/team-logo";
import { WatchLinks } from "@/components/board/watch-links";
import { trackedTeamMap } from "@/config/tracked-teams";
import {
  countdown,
  dayLabel,
  formatTime,
  LEAGUE_LABELS,
  matchupLabel,
  parseTime
} from "@/lib/sports/board-view";
import type { DashboardTeam } from "@/lib/sports/types";

/** The board's headline: the live game, else the next game to start, with where to watch. */
export function FeaturedGame({ team, now }: { team: DashboardTeam | null; now: Date }) {
  if (!team) {
    return (
      <Paper sx={{ p: { xs: 2.5, md: 3.5 } }} variant="outlined">
        <Typography variant="overline" color="text.secondary">
          Next up
        </Typography>
        <Typography variant="h5" sx={{ mt: 0.5 }}>
          No games in the next seven days
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          Every tracked team is off or between seasons. The board fills in as schedules publish.
        </Typography>
      </Paper>
    );
  }

  const config = trackedTeamMap.get(team.teamKey);
  const color = config?.primaryColor ?? "#1b2533";
  const live = team.state === "live";
  const start = parseTime(team.startTime);

  return (
    <Paper
      sx={{
        background: `linear-gradient(120deg, ${alpha(color, 0.1)} 0%, ${alpha(color, 0.02)} 55%, #ffffff 100%)`,
        borderColor: alpha(color, 0.25),
        overflow: "hidden",
        p: { xs: 2.5, md: 3.5 },
        position: "relative"
      }}
      variant="outlined"
    >
      <Box
        aria-hidden
        sx={{ background: color, bottom: 0, left: 0, position: "absolute", top: 0, width: 5 }}
      />
      <Stack
        direction={{ xs: "column", md: "row" }}
        sx={{ alignItems: { md: "center" }, gap: { xs: 2, md: 4 }, justifyContent: "space-between" }}
      >
        <Stack direction="row" sx={{ alignItems: "center", gap: 2, minWidth: 0 }}>
          <TeamLogo size={64} teamKey={team.teamKey} />
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
              {live ? (
                <Chip
                  color="error"
                  icon={<FiberManualRecordRoundedIcon />}
                  label="Live now"
                  size="small"
                  sx={{ fontWeight: 700 }}
                />
              ) : (
                <Typography variant="overline" color="text.secondary">
                  Next up
                </Typography>
              )}
              <Typography variant="overline" color="text.secondary">
                {LEAGUE_LABELS[team.league]}
              </Typography>
            </Stack>
            <Typography component="h2" variant="h4" sx={{ lineHeight: 1.1, mt: 0.25 }}>
              {config?.shortName ?? team.displayName}{" "}
              <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>
                {matchupLabel(team)}
              </Box>
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75 }}>
              {live
                ? team.statusText ?? "In progress"
                : start
                  ? `${dayLabel(start, now)} · ${formatTime(team.startTime)} · ${countdown(start, now)}`
                  : "Start time to be announced"}
            </Typography>
          </Box>
        </Stack>

        {live && team.score ? (
          <Box
            aria-label={`Score ${team.score.team} to ${team.score.opponent}`}
            sx={{ fontFamily: "var(--font-mono)", fontSize: { xs: 40, md: 52 }, fontWeight: 700, lineHeight: 1 }}
          >
            {team.score.team}
            <Box component="span" sx={{ color: "text.disabled", mx: 1.5 }}>
              –
            </Box>
            {team.score.opponent}
          </Box>
        ) : null}

        <Box sx={{ maxWidth: { md: 420 } }}>
          <Typography variant="overline" color="text.secondary">
            Where to watch
          </Typography>
          <Box sx={{ mt: 0.5 }}>
            <WatchLinks size="medium" team={team} />
          </Box>
        </Box>
      </Stack>
    </Paper>
  );
}
