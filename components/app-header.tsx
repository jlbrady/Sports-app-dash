"use client";

import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import LoginRoundedIcon from "@mui/icons-material/LoginRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import MonitorHeartRoundedIcon from "@mui/icons-material/MonitorHeartRounded";
import PaidRoundedIcon from "@mui/icons-material/PaidRounded";
import ScienceRoundedIcon from "@mui/icons-material/ScienceRounded";
import { Box, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { BrandMark } from "@/components/brand-mark";
import { TradingModeToggle } from "@/components/live/trading-mode-toggle";
import { StatusDot } from "@/components/system/status";
import { GUEST_HINT, useViewerRole } from "@/components/viewer";
import type { CheckStatus } from "@/lib/system/types";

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
    hint: "Strategies: live, paper and testing",
    icon: <ScienceRoundedIcon fontSize="small" />
  },
  {
    href: "/live",
    label: "Live",
    hint: "Real-money trading: switch, limits, positions",
    icon: <PaidRoundedIcon fontSize="small" />
  },
  {
    href: "/system",
    label: "System",
    hint: "End-to-end system health",
    icon: <MonitorHeartRoundedIcon fontSize="small" />
  }
];

const STATUS_POLL_MS = 60_000;

interface HeaderStatus {
  status: CheckStatus;
  headline: string;
  attention: string[];
}

/** Overall health for the System nav dot, polled while the tab is visible. */
function useSystemStatus(enabled: boolean): HeaderStatus | null {
  const [state, setState] = useState<HeaderStatus | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/system/status", { cache: "no-store" });
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as HeaderStatus;
        if (!cancelled) setState(body);
      } catch {
        if (!cancelled) {
          setState({ status: "critical", headline: "System status unavailable", attention: [] });
        }
      }
    };
    void load();
    const timer = window.setInterval(load, STATUS_POLL_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [enabled]);

  return state;
}

async function signOut() {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } finally {
    window.location.assign("/login");
  }
}

function isActive(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppHeader() {
  const pathname = usePathname() ?? "/";
  const onLogin = pathname === "/login";
  const systemStatus = useSystemStatus(!onLogin);
  const role = useViewerRole();

  if (onLogin) return null;

  return (
    <>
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
          maxWidth: ["/research", "/system", "/live"].some((prefix) => pathname.startsWith(prefix)) ? 1440 : 1600,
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
          <BrandMark size={36} />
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
                aria-label={item.label}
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
                <Typography
                  sx={{ display: { xs: "none", sm: "inline" }, fontSize: "0.86rem", fontWeight: 600 }}
                  variant="inherit"
                >
                  {item.label}
                </Typography>
                {item.href === "/system" && systemStatus ? (
                  <Tooltip
                    title={[systemStatus.headline, ...systemStatus.attention].join(" · ")}
                  >
                    <Box component="span" sx={{ display: "inline-flex" }}>
                      <StatusDot size={9} status={systemStatus.status} />
                    </Box>
                  </Tooltip>
                ) : null}
              </Box>
            );
          })}
          <TradingModeToggle />
          {role ? (
            <Stack alignItems="center" direction="row" gap={0.25}>
              <Tooltip title={role === "guest" ? GUEST_HINT : "Signed in as the owner"}>
                <Typography
                  aria-label={`Signed in as ${role === "guest" ? "Guest" : "Owner"}`}
                  color="text.secondary"
                  sx={{ display: { xs: "none", sm: "inline" }, fontSize: "0.8rem", fontWeight: 600, pl: 0.5 }}
                  variant="inherit"
                >
                  {role === "guest" ? "Guest" : "Owner"}
                </Typography>
              </Tooltip>
              <Tooltip title="Sign out of this device">
                <IconButton aria-label="Sign out" onClick={signOut} size="small" sx={{ color: "text.secondary" }}>
                  <LogoutRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          ) : (
            <Tooltip title="Sign in to see this site.">
              <IconButton
                aria-label="Sign in"
                component={Link}
                href={`/login?next=${encodeURIComponent(pathname)}`}
                size="small"
                sx={{ color: "#2f5b9a" }}
              >
                <LoginRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Stack>
      </Box>
    </>
  );
}
