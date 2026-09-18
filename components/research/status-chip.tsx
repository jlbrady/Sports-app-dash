import { Chip } from "@mui/material";
import { alpha } from "@mui/material/styles";

export type StatusTone = "live" | "upcoming" | "idle" | "error";

const toneColour: Record<StatusTone, string> = {
  live: "#3dd68c",
  upcoming: "#ffb454",
  idle: "#7296d1",
  error: "#ff6b7a"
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
        color: "#f4f7ff",
        fontWeight: 600
      }}
      variant="outlined"
    />
  );
}
