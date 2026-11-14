"use client";

import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import ScienceRoundedIcon from "@mui/icons-material/ScienceRounded";
import { Box, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ResearchAutoRefresh } from "@/components/research/research-auto-refresh";

interface NavItem {
  href: string;
  label: string;
  hint: string;
  icon: ReactNode;
}

const navItems: NavItem[] = [
  {
    href: "/",
    label: "Board",
    hint: "Live team board",
    icon: <DashboardRoundedIcon fontSize="small" />
  },
  {
    href: "/research",
    label: "Research",
    hint: "Opportunities and paper trades",
    icon: <ScienceRoundedIcon fontSize="small" />
  }
];

function isActive(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppHeader() {
  const pathname = usePathname() ?? "/";

  return (
    <>
      <ResearchAutoRefresh enabled={pathname.startsWith("/research")} />
      <Box
        component="header"
        sx={{
          backgroundColor: "#ffffff",
          borderBottom: `1px solid ${alpha("#1b2533", 0.1)}`,
          position: "sticky",
          top: 0,
          zIndex: (theme) => theme.zIndex.appBar
        }}
      >
      <Box
        component="a"
        href="#main-content"
        sx={{
          backgroundColor: "background.paper",
          border: `1px solid ${alpha("#2f5b9a", 0.4)}`,
          borderRadius: 999,
          color: "text.primary",
          left: -9999,
          px: 2,
          py: 1,
          position: "absolute",
          top: 8,
          zIndex: 1,
          "&:focus-visible": {
            left: 16,
            outline: `2px solid ${alpha("#2f5b9a", 0.7)}`,
            outlineOffset: 2
          }
        }}
      >
        Skip to content
      </Box>

      <Stack
        alignItems="center"
        direction="row"
        gap={2}
        justifyContent="space-between"
        sx={{
          boxSizing: "border-box",
          marginInline: "auto",
          maxWidth: pathname.startsWith("/research") ? 1440 : 1600,
          px: { xs: 2, md: 3 },
          py: 1.25,
          width: "100%"
        }}
      >
        <Box
          component={Link}
          href="/"
          sx={{
            alignItems: "center",
            color: "inherit",
            display: "flex",
            gap: 1.25,
            minWidth: 0
          }}
        >
          <Box
            aria-hidden
            sx={{
              background: "#1b2533",
              borderRadius: "6px",
              color: "#ffffff",
              display: "grid",
              flexShrink: 0,
              fontFamily: "var(--font-mono)",
              fontSize: "0.72rem",
              fontWeight: 700,
              height: 34,
              letterSpacing: "0.02em",
              placeItems: "center",
              width: 34
            }}
          >
            SSD
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{ fontWeight: 600, lineHeight: 1.15, whiteSpace: "nowrap", display: { xs: "none", sm: "block" } }}
              variant="subtitle1"
            >
              SillySportsDash
            </Typography>
            <Typography
              color="text.secondary"
              sx={{
                display: { xs: "none", sm: "block" },
                fontSize: "0.66rem",
                letterSpacing: "0.2em",
                textTransform: "uppercase"
              }}
              variant="caption"
            >
              Sports control room
            </Typography>
          </Box>
        </Box>

        <Box
          aria-label="Primary"
          component="nav"
          sx={{ alignItems: "center", display: "flex", flexShrink: 0, gap: 1 }}
        >
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);

            return (
              <Box
                aria-current={active ? "page" : undefined}
                component={Link}
                href={item.href}
                key={item.href}
                sx={{
                  alignItems: "center",
                  backgroundColor: active ? alpha("#2f5b9a", 0.16) : "transparent",
                  border: `1px solid ${active ? alpha("#2f5b9a", 0.44) : alpha("#1b2533", 0.12)}`,
                  borderRadius: "6px",
                  color: active ? "#2f5b9a" : "text.secondary",
                  display: "flex",
                  gap: 0.75,
                  px: { xs: 1.25, sm: 1.6 },
                  py: 0.75,
                  textDecoration: "none",
                  transition: "background-color 120ms ease, border-color 120ms ease",
                  "&:hover": {
                    backgroundColor: active ? alpha("#2f5b9a", 0.22) : alpha("#1b2533", 0.06),
                    borderColor: alpha("#2f5b9a", 0.4)
                  },
                  "&:focus-visible": {
                    outline: `2px solid ${alpha("#2f5b9a", 0.7)}`,
                    outlineOffset: 2
                  }
                }}
              >
                {item.icon}
                <Typography sx={{ fontSize: "0.86rem", fontWeight: 600 }} variant="inherit">
                  {item.label}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Stack>
      </Box>
    </>
  );
}
