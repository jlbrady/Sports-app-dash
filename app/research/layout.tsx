import { Box, Chip, Stack, Typography } from "@mui/material";
import type { Metadata } from "next";
import type { ReactNode } from "react";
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
      <Stack spacing={2.5} sx={{ minWidth: 0, "& > *": { minWidth: 0 } }}>
        <Box component="header" sx={{ minWidth: 0 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            sx={{
              alignItems: { xs: "flex-start", sm: "center" },
              gap: 1,
              justifyContent: "space-between"
            }}
          >
            <Stack
              direction="row"
              useFlexGap
              sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.25 }}
            >
              <Typography component="h1" variant="h4">
                Research
              </Typography>
              <Chip label="Paper Trading / Demo" size="small" variant="outlined" />
            </Stack>
            <Typography color="text.secondary" variant="caption">
              Stored data updates every 60 seconds
            </Typography>
          </Stack>
          <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
            Opportunities, paper trades and results. No real-money order is submitted.
          </Typography>
        </Box>
        <ResearchTabs />
        {children}
      </Stack>
    </Box>
  );
}
