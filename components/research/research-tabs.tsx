"use client";

import { Box, Tab, Tabs } from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/research", label: "Opportunities" },
  { href: "/research/trades", label: "Paper trades" },
  { href: "/research/performance", label: "Results" },
  { href: "/research/history", label: "History" },
  { href: "/research/observations", label: "Observations" }
];

export function ResearchTabs() {
  const pathname = usePathname() ?? "/research";
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.href === pathname)
  );

  return (
    <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
      <Tabs aria-label="Research sections" scrollButtons={false} value={activeIndex} variant="scrollable">
        {tabs.map((tab) => (
          <Tab
            component={Link}
            href={tab.href}
            key={tab.href}
            label={tab.label}
            sx={{ fontWeight: 600, textTransform: "none" }}
          />
        ))}
      </Tabs>
    </Box>
  );
}
