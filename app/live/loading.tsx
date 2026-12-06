import { Box, Skeleton } from "@mui/material";

/** Shown while the Live page renders: title, then its sections (the home placeholder is home-only). */
export default function LiveLoading() {
  return (
    <Box aria-busy="true" aria-label="Loading" sx={{ display: "grid", gap: 2, maxWidth: 1440, mx: "auto", px: { xs: 2, md: 3 }, py: 3 }}>
      <Skeleton height={36} variant="text" width={200} />
      <Skeleton height={20} variant="text" width={420} />
      {[120, 180, 260].map((height, i) => (
        <Skeleton height={height} key={i} sx={{ borderRadius: 1 }} variant="rounded" />
      ))}
    </Box>
  );
}
