import { Box, Chip, Stack, Typography } from "@mui/material";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ResearchTabs } from "@/components/research/research-tabs";

export const metadata: Metadata = {
  title: "Paper Trading — SillySportsDash",
  description: "Live market opportunities, paper trades and simulated results."
};

export default function ResearchLayout({ children }: { children: ReactNode }) {
  return (
    <Box component="main" id="main-content" sx={{ width: "100%", maxWidth: 1440, mx: "auto", px: { xs: 2, md: 3 }, py: 3 }}>
      <Stack spacing={2.5} sx={{ minWidth: 0, "& > *": { minWidth: 0 } }}>
        <Box component="header">
          <Stack direction="row" useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
            <Typography component="h1" variant="h4">Paper trading</Typography>
            <Chip label="Paper Trading / Demo" size="small" variant="outlined" />
          </Stack>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>
            Track market opportunities and simulated results. No real-money order is submitted.
          </Typography>
        </Box>
        <ResearchTabs />
        {children}
      </Stack>
    </Box>
  );
}
