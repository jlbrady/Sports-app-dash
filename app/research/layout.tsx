import { Alert, Box, Chip, Paper, Stack, Typography } from "@mui/material";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ResearchTabs } from "@/components/research/research-tabs";

export const metadata: Metadata = {
  title: "Research Lab — SillySportsDash",
  description:
    "Quantitative sports-market research: +EV opportunities, observation history, demo trades and simulated performance."
};

export default function ResearchLayout({ children }: { children: ReactNode }) {
  return (
    <Box component="main" id="main-content" sx={{ px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      <Box sx={{ display: "grid", gap: 3, marginInline: "auto", maxWidth: 1600 }}>
        <Paper sx={{ borderRadius: "28px", overflow: "hidden", p: { xs: 2.5, md: 3.5 }, position: "relative" }}>
          <Box
            sx={{
              background:
                "radial-gradient(circle at 12% 0%, rgba(106, 158, 232, 0.12), transparent 46%), radial-gradient(circle at 100% 10%, rgba(88, 171, 132, 0.09), transparent 32%)",
              inset: 0,
              pointerEvents: "none",
              position: "absolute"
            }}
          />
          <Stack spacing={1.5} sx={{ position: "relative" }}>
            <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
              <Chip color="primary" label="Quantitative research" />
              <Chip label="◎ Read-only" variant="outlined" />
              <Chip color="warning" label="Paper Trading / Demo" />
            </Stack>
            <Typography color="text.secondary" variant="overline">
              Market research
            </Typography>
            <Typography component="h1" sx={{ fontSize: { xs: "2.1rem", md: "3.2rem" }, mt: 0.5 }} variant="h1">
              Research Lab
            </Typography>
            <Typography color="text.secondary" sx={{ lineHeight: 1.8, maxWidth: 860 }} variant="body1">
              +EV opportunities, observation history and simulated performance from the fair-value
              research pipeline. The Python backend owns every quantitative value — fair probability,
              edge, expected return, settlement and P&amp;L — and this dashboard presents them
              read-only. Nothing here places a wager.
            </Typography>
            <Alert severity="warning" variant="outlined">
              <strong>Paper Trading / Demo.</strong> Entries are simulated at an observed market
              quote and labelled as assumed taker fills. No real-money order is submitted. Estimated
              EV is not realized performance, and live, synthetic and mixed data are always labelled
              separately.
            </Alert>
          </Stack>
        </Paper>

        <ResearchTabs />

        {children}
      </Box>
    </Box>
  );
}
