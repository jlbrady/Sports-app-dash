import { Box, Skeleton, Stack } from "@mui/material";

/**
 * Shown the instant a research tab is clicked, while the server renders the page. Mirrors the
 * page layout (status line, KPI row, table) so the content does not jump when it arrives.
 */
export default function ResearchLoading() {
  return (
    <Box aria-busy="true" aria-label="Loading" sx={{ display: "grid", gap: 2.5, minWidth: 0 }}>
      <Skeleton height={24} variant="text" width={280} />
      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(5, minmax(0, 1fr))" }
        }}
      >
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton height={96} key={i} sx={{ borderRadius: 2 }} variant="rounded" />
        ))}
      </Box>
      <Stack spacing={1}>
        <Skeleton height={44} sx={{ borderRadius: 1 }} variant="rounded" />
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton height={36} key={i} variant="rounded" />
        ))}
      </Stack>
    </Box>
  );
}
