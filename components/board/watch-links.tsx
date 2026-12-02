import LiveTvRoundedIcon from "@mui/icons-material/LiveTvRounded";
import ScoreboardRoundedIcon from "@mui/icons-material/ScoreboardRounded";
import { Chip, Stack, Tooltip } from "@mui/material";

import { leaguePackage, watchOptions } from "@/lib/sports/watch-links";
import type { DashboardTeam } from "@/lib/sports/types";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

/**
 * Where to watch: one chip per listed channel, linked to the app that streams it, then the
 * game page (ESPN gamecast). With no listed channel, the league's out-of-market package.
 */
export function WatchLinks({
  team,
  size = "small"
}: {
  team: Pick<DashboardTeam, "broadcasts" | "gameUrl" | "league">;
  size?: "small" | "medium";
}) {
  const options = watchOptions(team.broadcasts);
  const fallback = options.length === 0 ? leaguePackage(team.league) : null;

  return (
    <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>
      {options.map(({ broadcast, link }) => {
        const label = broadcast.inferred ? `${broadcast.name} · usual channel` : broadcast.name;
        const hint = link
          ? `Watch on ${link.label}${broadcast.inferred ? " (the team's regional network; not listed for this game)" : ""}`
          : "Channel listed by the source; no stream link known";
        return (
          <Tooltip key={broadcast.name} title={hint}>
            {link ? (
              <Chip
                clickable
                color="primary"
                component="a"
                href={link.url}
                icon={<LiveTvRoundedIcon />}
                label={label}
                size={size}
                variant={broadcast.inferred ? "outlined" : "filled"}
                {...external}
              />
            ) : (
              <Chip icon={<LiveTvRoundedIcon />} label={label} size={size} variant="outlined" />
            )}
          </Tooltip>
        );
      })}
      {fallback ? (
        <Tooltip title="No channel listed for this game: the league's out-of-market package">
          <Chip
            clickable
            component="a"
            href={fallback.url}
            icon={<LiveTvRoundedIcon />}
            label={fallback.label}
            size={size}
            variant="outlined"
            {...external}
          />
        </Tooltip>
      ) : null}
      {team.gameUrl ? (
        <Chip
          clickable
          component="a"
          href={team.gameUrl}
          icon={<ScoreboardRoundedIcon />}
          label="Gamecast"
          size={size}
          variant="outlined"
          {...external}
        />
      ) : null}
    </Stack>
  );
}
