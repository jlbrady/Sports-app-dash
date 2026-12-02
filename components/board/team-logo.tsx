import { Avatar } from "@mui/material";
import { alpha } from "@mui/material/styles";

import { trackedTeamMap } from "@/config/tracked-teams";
import { getTeamInitials } from "@/lib/sports/board-view";
import type { TeamKey } from "@/lib/sports/types";

/** The team's logo on a light tile; initials if the logo CDN is blocked. */
export function TeamLogo({ teamKey, size = 40 }: { teamKey: TeamKey; size?: number }) {
  const team = trackedTeamMap.get(teamKey);
  const color = team?.primaryColor ?? "#1b2533";

  return (
    <Avatar
      alt=""
      src={team?.logoUrl}
      variant="rounded"
      slotProps={{ img: { style: { objectFit: "contain", padding: size * 0.12 } } }}
      sx={{
        bgcolor: alpha(color, 0.06),
        border: `1px solid ${alpha(color, 0.16)}`,
        borderRadius: `${Math.round(size * 0.28)}px`,
        color,
        fontSize: size * 0.32,
        fontWeight: 700,
        height: size,
        width: size
      }}
    >
      {getTeamInitials(team?.shortName ?? teamKey)}
    </Avatar>
  );
}
