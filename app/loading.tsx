import { Box, Skeleton } from "@mui/material";

/** Shown while the dashboard renders, so navigation responds immediately. */
export default function HomeLoading() {
  return (
    <Box aria-busy="true" sx={{ maxWidth: 1440, mx: "auto", px: { xs: 2, md: 3 }, py: 3 }}>
      <Skeleton height={56} sx={{ mb: 2 }} variant="rounded" />
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton height={260} key={i} sx={{ borderRadius: 2 }} variant="rounded" />
        ))}
      </Box>
    </Box>
  );
}
