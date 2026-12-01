import { Box } from "@mui/material";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Live trading — SillySportsDash",
  description: "Real-money trading: switch, limits, positions and orders."
};

export default function LiveLayout({ children }: { children: ReactNode }) {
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
