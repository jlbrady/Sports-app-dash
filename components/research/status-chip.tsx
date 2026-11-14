import { Chip } from "@mui/material";
import { alpha } from "@mui/material/styles";

export type StatusTone = "live" | "upcoming" | "idle" | "error";

const toneColour: Record<StatusTone, string> = {
  live: "#1f7a4d",
  upcoming: "#a86512",
  idle: "#8296b5",
  error: "#b3363a"
};

export function StatusChip({ label, tone }: { label: string; tone: StatusTone }) {
  const colour = toneColour[tone];

  return (
    <Chip
      label={label}
      size="small"
      sx={{
        backgroundColor: alpha(colour, 0.16),
        borderColor: alpha(colour, 0.36),
        color: "#1b2533",
        fontWeight: 600
      }}
      variant="outlined"
    />
  );
}
