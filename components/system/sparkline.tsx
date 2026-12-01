import { Box } from "@mui/material";

const WIDTH = 240;

/**
 * Minimal SVG line over a fixed domain (no chart dependency, matching PerformanceChart).
 * Gaps (null) break the line. `threshold` draws a dashed reference, e.g. the warn level.
 */
export function Sparkline({
  values,
  min = 0,
  max,
  color,
  threshold,
  height = 44,
  label
}: {
  values: (number | null | undefined)[];
  min?: number;
  max?: number;
  color: string;
  threshold?: number;
  height?: number;
  label: string;
}) {
  const finite = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (finite.length < 2) {
    return (
      <Box sx={{ color: "text.secondary", fontSize: "0.75rem", height, display: "flex", alignItems: "center" }}>
        Collecting history…
      </Box>
    );
  }
  const top = max ?? Math.max(...finite, threshold ?? -Infinity);
  const bottom = Math.min(min, ...finite);
  const span = top - bottom || 1;
  const step = WIDTH / Math.max(1, values.length - 1);
  const y = (v: number) => height - 2 - ((v - bottom) / span) * (height - 4);

  const segments: string[] = [];
  let current = "";
  values.forEach((v, i) => {
    if (typeof v !== "number" || !Number.isFinite(v)) {
      if (current) segments.push(current);
      current = "";
      return;
    }
    current += `${current ? "L" : "M"}${(i * step).toFixed(1)},${y(v).toFixed(1)}`;
  });
  if (current) segments.push(current);

  return (
    <Box
      aria-label={label}
      component="svg"
      preserveAspectRatio="none"
      role="img"
      sx={{ display: "block", height, overflow: "visible", width: "100%" }}
      viewBox={`0 0 ${WIDTH} ${height}`}
    >
      <title>{label}</title>
      {threshold !== undefined && threshold <= top && threshold >= bottom ? (
        <line
          stroke={color}
          strokeDasharray="3 3"
          strokeOpacity={0.35}
          vectorEffect="non-scaling-stroke"
          x1={0}
          x2={WIDTH}
          y1={y(threshold)}
          y2={y(threshold)}
        />
      ) : null}
      {segments.map((d) => (
        <path d={d} fill="none" key={d} stroke={color} strokeWidth={1.75} vectorEffect="non-scaling-stroke" />
      ))}
    </Box>
  );
}
