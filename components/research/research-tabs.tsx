"use client";

import { Box, Tab, Tabs } from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const tabs = [
  { href: "/research", label: "Opportunities" },
  { href: "/research/trades", label: "Paper trades" },
  { href: "/research/performance", label: "Results" },
  { href: "/research/history", label: "History" },
  { href: "/research/observations", label: "Observations" }
];

export function ResearchTabs() {
  const pathname = usePathname() ?? "/research";
  const routeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.href === pathname)
  );
  // Highlight the clicked tab immediately; the route catches up when the page has rendered.
  const [activeIndex, setActiveIndex] = useState(routeIndex);
  useEffect(() => setActiveIndex(routeIndex), [routeIndex]);

  return (
    <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
      <Tabs
        aria-label="Research sections"
        onChange={(_, index: number) => setActiveIndex(index)}
        scrollButtons={false}
        value={activeIndex}
        variant="scrollable"
      >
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
