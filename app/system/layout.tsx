import { Box } from "@mui/material";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "System health — SillySportsDash",
  description: "End-to-end health: server, storage, data pipeline, request budget, API and website."
};

export default function SystemLayout({ children }: { children: ReactNode }) {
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
      {children}
    </Box>
  );
}
