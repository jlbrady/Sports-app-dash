import { Box, Chip, Stack, Typography } from "@mui/material";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";

import { BookSelector } from "@/components/research/book-selector";
import { ResearchTabs } from "@/components/research/research-tabs";

export const metadata: Metadata = {
  title: "Research — SillySportsDash",
  description: "Market opportunities, paper trades and simulated results."
};

export default function ResearchLayout({ children }: { children: ReactNode }) {
  return (
    <Box
      component="main"
      id="main-content"
      sx={{
        boxSizing: "border-box",
        maxWidth: 1440,
        minWidth: 0,
        mx: "auto",
        px: { xs: 2, md: 3 },
        py: { xs: 2.5, md: 3.5 },
        width: "100%"
      }}
    >
      <Stack spacing={2} sx={{ minWidth: 0, "& > *": { minWidth: 0 } }}>
        <Box component="header" sx={{ minWidth: 0 }}>
          <Stack
            direction="row"
            useFlexGap
            sx={{ alignItems: "baseline", flexWrap: "wrap", gap: 1.5 }}
          >
            <Typography component="h1" sx={{ fontWeight: 700, fontSize: { xs: "1.5rem", md: "1.75rem" } }}>
              Paper trading research
            </Typography>
            <Chip label="Simulated · no real orders" size="small" variant="outlined" />
          </Stack>
          <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="body2">
            Pregame asks on Kalshi, Novig and ProphetX priced against Pinnacle no-vig odds. Kalshi
            positions are simulated $10 taker fills; the best-venue strategy takes one $10 position per
            game on whichever book is most lucrative. Results settle from each venue&apos;s final result;
            ProphetX publishes none, so its positions settle from the matching Kalshi contract.
          </Typography>
        </Box>
        <Suspense fallback={null}>
          <ResearchTabs />
          <BookSelector />
        </Suspense>
        {children}
      </Stack>
    </Box>
  );
}
