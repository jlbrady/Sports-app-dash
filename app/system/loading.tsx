import { Box, Skeleton } from "@mui/material";

/** Mirrors the System page (banner, data flow, four tiles, checks) so nothing jumps. */
export default function SystemLoading() {
  return (
    <Box aria-busy="true" aria-label="Loading" sx={{ display: "grid", gap: 2.5, minWidth: 0 }}>
      <Skeleton height={40} variant="text" width={260} />
      <Skeleton height={120} sx={{ borderRadius: 2 }} variant="rounded" />
      <Skeleton height={130} sx={{ borderRadius: 2 }} variant="rounded" />
      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }
        }}
      >
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton height={150} key={i} sx={{ borderRadius: 2 }} variant="rounded" />
        ))}
      </Box>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton height={52} key={i} sx={{ borderRadius: 2 }} variant="rounded" />
      ))}
    </Box>
  );
}
