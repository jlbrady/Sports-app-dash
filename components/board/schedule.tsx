import FiberManualRecordRoundedIcon from "@mui/icons-material/FiberManualRecordRounded";
import { Box, Chip, Divider, Paper, Stack, Typography } from "@mui/material";

import { TeamLogo } from "@/components/board/team-logo";
import { WatchLinks } from "@/components/board/watch-links";
import { trackedTeamMap } from "@/config/tracked-teams";
import { formatTime, LEAGUE_LABELS, matchupLabel, scheduleDays } from "@/lib/sports/board-view";
import type { DashboardTeam } from "@/lib/sports/types";

/** This week's games, one row per game, grouped by Eastern day. */
export function Schedule({ teams, now }: { teams: DashboardTeam[]; now: Date }) {
  const days = scheduleDays(teams, now);

  return (
    <Paper aria-labelledby="schedule-heading" component="section" variant="outlined">
      <Box sx={{ px: { xs: 2, md: 3 }, pt: 2.5, pb: 1 }}>
        <Typography component="h2" id="schedule-heading" variant="h6">
          This week
        </Typography>
        <Typography color="text.secondary" variant="body2">
          Every tracked game in the next seven days, Eastern time. Channel chips open the app that
          streams them.
        </Typography>
      </Box>
      {days.length === 0 ? (
        <Typography color="text.secondary" sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
          No games scheduled this week for the selected leagues.
        </Typography>
      ) : (
        days.map((day) => (
          <Box key={day.label} sx={{ pb: 1 }}>
            <Typography
              component="h3"
              sx={{
                bgcolor: "background.default",
                borderBlock: 1,
                borderColor: "divider",
                color: "text.secondary",
                fontWeight: 700,
                letterSpacing: "0.06em",
                px: { xs: 2, md: 3 },
                py: 0.75,
                textTransform: "uppercase"
              }}
              variant="caption"
            >
              {day.label}
            </Typography>
            <Stack divider={<Divider flexItem />}>
              {day.teams.map((team) => (
                <GameRow key={team.teamKey} team={team} />
              ))}
            </Stack>
          </Box>
        ))
      )}
    </Paper>
  );
}

function GameRow({ team }: { team: DashboardTeam }) {
  const config = trackedTeamMap.get(team.teamKey);
  const live = team.state === "live";

  return (
    <Box
      sx={{
        alignItems: "center",
        display: "grid",
        gap: { xs: 1, md: 2 },
        gridTemplateColumns: { xs: "auto 1fr", md: "104px auto minmax(200px, 1.2fr) minmax(220px, 2fr)" },
        px: { xs: 2, md: 3 },
        py: 1.5
      }}
    >
      <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}>
        {live ? (
          <Chip color="error" icon={<FiberManualRecordRoundedIcon />} label="Live" size="small" />
        ) : (
          <Typography sx={{ fontFamily: "var(--font-mono)", fontWeight: 600, whiteSpace: "nowrap" }} variant="body2">
            {formatTime(team.startTime) ?? "TBA"}
          </Typography>
        )}
      </Box>
      <TeamLogo size={36} teamKey={team.teamKey} />
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600 }} noWrap>
          {config?.shortName ?? team.displayName}{" "}
          <Box component="span" sx={{ color: "text.secondary", fontWeight: 400 }}>
            {matchupLabel(team)}
          </Box>
        </Typography>
        <Typography color="text.secondary" variant="caption">
          {LEAGUE_LABELS[team.league]}
          {team.seasonContext?.record ? ` · ${team.seasonContext.record}` : ""}
          {live && team.score ? ` · ${team.score.team}–${team.score.opponent}` : ""}
          {live && team.statusText ? ` · ${team.statusText}` : ""}
          {team.sourceStatus === "stale" ? " · cached data" : ""}
        </Typography>
      </Box>
      <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}>
        <WatchLinks team={team} />
      </Box>
    </Box>
  );
}
