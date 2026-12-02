import { Box, Chip, Paper, Stack, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

import { TeamLogo } from "@/components/board/team-logo";
import { trackedTeamMap } from "@/config/tracked-teams";
import {
  dayLabel,
  formatResult,
  formatShortDate,
  formatTime,
  LEAGUE_LABELS,
  matchupLabel,
  parseTime
} from "@/lib/sports/board-view";
import type { DashboardTeam, GameOutcome } from "@/lib/sports/types";

const outcomeColor: Record<GameOutcome, string> = {
  W: "#1f7a4d",
  L: "#b3363a",
  T: "#5b6675"
};

/** One team at a glance: record, standing or ranking, recent form, and its next game. */
export function TeamTile({ team, now }: { team: DashboardTeam; now: Date }) {
  const config = trackedTeamMap.get(team.teamKey);
  const color = config?.primaryColor ?? "#1b2533";
  const context = team.seasonContext;
  const offSeason = team.state === "season-complete";
  const start = parseTime(team.startTime);
  const form = (context?.recentResults ?? (context?.lastResult ? [context.lastResult] : [])).slice(0, 5);

  return (
    <Paper
      component="article"
      aria-label={team.displayName}
      sx={{
        borderTop: `3px solid ${color}`,
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        opacity: offSeason ? 0.85 : 1,
        p: 2
      }}
      variant="outlined"
    >
      <Stack direction="row" sx={{ alignItems: "center", gap: 1.5 }}>
        <TeamLogo size={44} teamKey={team.teamKey} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700 }} noWrap>
            {config?.shortName ?? team.displayName}
          </Typography>
          <Typography color="text.secondary" variant="caption">
            {LEAGUE_LABELS[team.league]}
          </Typography>
        </Box>
        {context?.ranking ? (
          <Tooltip title={context.rankingSource ?? "Ranking"}>
            <Chip label={context.ranking} size="small" sx={{ bgcolor: alpha(color, 0.1), fontWeight: 700 }} />
          </Tooltip>
        ) : null}
      </Stack>

      {context?.record || context?.standing || context?.ranking ? (
        <Box>
          {context.record ? (
            <Typography sx={{ fontFamily: "var(--font-mono)", fontWeight: 700 }} variant="h6">
              {context.record}
            </Typography>
          ) : null}
          <Typography color="text.secondary" variant="caption">
            {[context.standing, context.ranking && context.rankingSource ? `${context.ranking} ${context.rankingSource}` : null]
              .filter(Boolean)
              .join(" · ")}
          </Typography>
        </Box>
      ) : offSeason ? (
        <Typography color="text.secondary" sx={{ fontWeight: 600 }} variant="body2">
          Off-season
        </Typography>
      ) : null}

      {form.length > 0 ? (
        <Box>
          <Stack aria-label="Recent results" direction="row" sx={{ gap: 0.5 }}>
            {form.map((result) => (
              <Tooltip
                key={`${result.date}-${result.opponent}`}
                title={`${formatResult(result)}${formatShortDate(result.date) ? ` · ${formatShortDate(result.date)}` : ""}`}
              >
                <Box
                  sx={{
                    bgcolor: alpha(outcomeColor[result.outcome], 0.12),
                    borderRadius: "6px",
                    color: outcomeColor[result.outcome],
                    fontSize: 12,
                    fontWeight: 700,
                    height: 24,
                    lineHeight: "24px",
                    textAlign: "center",
                    width: 24
                  }}
                >
                  {result.outcome}
                </Box>
              </Tooltip>
            ))}
          </Stack>
          {context?.lastResult ? (
            <Typography color="text.secondary" sx={{ display: "block", mt: 0.5 }} variant="caption">
              Last: {formatResult(context.lastResult)}
            </Typography>
          ) : null}
        </Box>
      ) : null}

      <Box sx={{ borderTop: 1, borderColor: "divider", mt: "auto", pt: 1.25 }}>
        {team.state === "live" ? (
          <Typography sx={{ color: "error.main", fontWeight: 700 }} variant="body2">
            Live {matchupLabel(team)}
            {team.score ? ` · ${team.score.team}–${team.score.opponent}` : ""}
          </Typography>
        ) : team.state === "upcoming" ? (
          <Typography variant="body2">
            <Box component="span" sx={{ fontWeight: 600 }}>
              {start ? `${dayLabel(start, now)}, ${formatTime(team.startTime)}` : "Next game"}
            </Box>{" "}
            {matchupLabel(team)}
          </Typography>
        ) : team.state === "source-error" ? (
          <Typography color="warning.main" variant="body2">
            Schedule temporarily unavailable (a data feed failed); retrying.
          </Typography>
        ) : (
          <Typography color="text.secondary" variant="body2">
            No games in the next seven days
          </Typography>
        )}
        {team.sourceStatus === "stale" ? (
          <Typography color="text.secondary" variant="caption">
            Showing cached data
          </Typography>
        ) : null}
      </Box>
    </Paper>
  );
}
