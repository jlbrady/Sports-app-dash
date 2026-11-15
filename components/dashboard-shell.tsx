"use client";

import AutoGraphRoundedIcon from "@mui/icons-material/AutoGraphRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";
import { startTransition, useEffect, useEffectEvent, useState } from "react";

import { TeamCard } from "@/components/team-card";
import { SourceHealthPanel } from "@/components/source-health-panel";
import { trackedTeamMap } from "@/config/tracked-teams";
import type { DashboardLeague, DashboardPayload, DashboardTeam } from "@/lib/sports/types";
import { boardNeedsRefresh } from "@/lib/sports/board-age";

const updatedAtFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit"
});

const leagueLabels: Record<DashboardLeague | "ALL", string> = {
  ALL: "All feeds",
  MLB: "MLB",
  NBA: "NBA",
  NHL: "NHL",
  NCAAF: "NCAA Football",
  NCAAMB: "NCAA Basketball",
  NCAAH: "NCAA Hockey"
};

const priorityOrder: Record<DashboardTeam["state"], number> = {
  live: 0,
  upcoming: 1,
  "source-error": 2,
  "season-complete": 3
};

export function DashboardShell({ initialData }: { initialData: DashboardPayload }) {
  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [selectedLeague, setSelectedLeague] = useState<DashboardLeague | "ALL">("ALL");

  const refreshData = useEffectEvent(async (force = false) => {
    try {
      setIsRefreshing(true);

      const response = await fetch(force ? "/api/dashboard?force=1" : "/api/dashboard", {
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error(`Dashboard request failed with ${response.status}`);
      }

      const nextData = (await response.json()) as DashboardPayload;

      startTransition(() => {
        setData(nextData);
        setRefreshError(null);
      });
    } catch (error) {
      setRefreshError(error instanceof Error ? error.message : "Unable to refresh dashboard");
    } finally {
      setIsRefreshing(false);
    }
  });

  useEffect(() => {
    // The server renders a cached board immediately; if it is over a minute old, fetch a
    // fresh one now rather than on the next 60 s poll. "Last sync" shows its age meanwhile.
    if (boardNeedsRefresh(initialData.generatedAt)) {
      void refreshData(false);
    }
    // Only on first open: later boards come from the poll below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void refreshData(false);
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, [refreshData]);

  const liveTeams = data.teams.filter((team) => team.state === "live");
  const upcomingTeams = data.teams.filter((team) => team.state === "upcoming");
  const staleTeams = data.teams.filter((team) => team.sourceStatus === "stale");
  const attentionTeams = data.teams.filter(
    (team) => team.sourceStatus === "stale" || team.state === "source-error"
  );

  const leagueOptions = [
    "ALL" as const,
    ...(Array.from(new Set(data.teams.map((team) => team.league))) as DashboardLeague[])
  ];

  const visibleTeams = data.teams
    .filter((team) => selectedLeague === "ALL" || team.league === selectedLeague)
    .sort((left, right) => {
      const stateDelta = priorityOrder[left.state] - priorityOrder[right.state];

      if (stateDelta !== 0) {
        return stateDelta;
      }

      return (
        (trackedTeamMap.get(left.teamKey)?.order ?? Number.MAX_SAFE_INTEGER) -
        (trackedTeamMap.get(right.teamKey)?.order ?? Number.MAX_SAFE_INTEGER)
      );
    });

  return (
    <Box
      aria-busy={isRefreshing}
      component="main"
      id="main-content"
      sx={{ px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}
    >
      <Box sx={{ display: "grid", gap: 3, marginInline: "auto", maxWidth: 1600 }}>
        <Paper
          sx={{
            borderRadius: "28px",
            overflow: "hidden",
            p: { xs: 2.5, md: 3.5 },
            position: "relative"
          }}
        >
          <Box
            sx={{
              background:
                "radial-gradient(circle at 20% 0%, rgba(106, 158, 232, 0.13), transparent 44%), radial-gradient(circle at 100% 12%, rgba(221, 164, 92, 0.09), transparent 30%)",
              inset: 0,
              pointerEvents: "none",
              position: "absolute"
            }}
          />

          <Stack
            direction={{ xs: "column", xl: "row" }}
            gap={3}
            justifyContent="space-between"
            sx={{ position: "relative" }}
          >
            <Box sx={{ maxWidth: 820 }}>
              <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1, mb: 1.5 }}>
                <Chip
                  color="primary"
                  icon={<DashboardRoundedIcon />}
                  label="Grafana-style control room"
                />
                <Chip
                  icon={<SensorsRoundedIcon />}
                  label="Refresh cadence: 60 seconds"
                  variant="outlined"
                />
              </Stack>

              <Typography color="text.secondary" variant="overline">
                Sports observability
              </Typography>
              <Typography sx={{ fontSize: { xs: "2.35rem", md: "3.8rem" }, mt: 1 }} variant="h1">
                NY + Michigan sports control room.
              </Typography>
              <Typography color="text.secondary" sx={{ lineHeight: 1.8, maxWidth: 720, mt: 2 }} variant="body1">
                Material UI panels keep live scores, watch information, and feed health readable at a glance,
                while official league sources stay ahead of fallback data wherever possible.
              </Typography>
            </Box>

            <Stack spacing={1.5} sx={{ alignItems: { xl: "flex-end" }, minWidth: { xl: 300 } }}>
              <Button
                color="primary"
                disabled={isRefreshing}
                onClick={() => {
                  void refreshData(true);
                }}
                startIcon={
                  isRefreshing ? <CircularProgress color="inherit" size={16} /> : <RefreshRoundedIcon />
                }
                sx={{
                  alignSelf: { xs: "stretch", sm: "flex-start", xl: "flex-end" },
                  minWidth: { sm: 260 }
                }}
                variant="contained"
              >
                {isRefreshing ? "Refreshing feeds..." : "Force refresh"}
              </Button>

              <Paper
                aria-live="polite"
                sx={{
                  backgroundColor: alpha("#3a4a60", 0.04),
                  borderRadius: "8px",
                  minWidth: { xs: 0, xl: 280 },
                  p: 1.75
                }}
                variant="outlined"
              >
                <Typography color="text.secondary" variant="overline">
                  Last sync
                </Typography>
                <Typography sx={{ mt: 0.4 }} variant="h6">
                  {updatedAtFormatter.format(new Date(data.generatedAt))} ET
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 0.8 }} variant="body2">
                  {isRefreshing
                    ? "Refreshing every feed now. The board below stays readable while this runs."
                    : refreshError
                      ? "The last refresh did not complete — the snapshot above is the newest one we have."
                      : "Manual refresh bypasses the in-memory cache and asks every upstream source for a fresh read."}
                </Typography>
              </Paper>
            </Stack>
          </Stack>

          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                xl: "repeat(4, minmax(0, 1fr))"
              },
              mt: 3
            }}
          >
            <SummaryPanel
              detail="Games actively in progress right now."
              icon={<NotificationsActiveRoundedIcon />}
              label="Live games"
              value={String(liveTeams.length)}
            />
            <SummaryPanel
              detail="Upcoming windows already lined up."
              icon={<TravelExploreRoundedIcon />}
              label="Next windows"
              value={String(upcomingTeams.length)}
            />
            <SummaryPanel
              detail="Total teams visible on this board."
              icon={<DashboardRoundedIcon />}
              label="Tracked teams"
              value={String(data.teams.length)}
            />
            <SummaryPanel
              detail={attentionTeams.length > 0 ? "Cached or degraded sources need attention." : "Every source is reporting cleanly."}
              icon={attentionTeams.length > 0 ? <WarningAmberRoundedIcon /> : <AutoGraphRoundedIcon />}
              label="Feed health"
              value={`${data.teams.length - attentionTeams.length}/${data.teams.length}`}
            />
          </Box>
        </Paper>

        <Paper sx={{ borderRadius: "8px", p: 2.25 }}>
          <Stack
            direction={{ xs: "column", lg: "row" }}
            gap={2}
            justifyContent="space-between"
          >
            <Box>
              <Typography color="text.secondary" variant="overline">
                Board controls
              </Typography>
              <Typography component="h2" id="board-controls-heading" sx={{ mt: 0.4 }} variant="h6">
                Filter by league without losing priority order
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: 620 }} variant="body2">
                Live cards stay at the top, upcoming windows stay next, and stale feeds remain visibly flagged like a dashboard alert queue.
              </Typography>
            </Box>

            <ToggleButtonGroup
              aria-labelledby="board-controls-heading"
              exclusive
              onChange={(_, nextValue: DashboardLeague | "ALL" | null) => {
                if (nextValue) {
                  setSelectedLeague(nextValue);
                }
              }}
              sx={{
                alignSelf: { lg: "center" },
                flexWrap: "wrap",
                gap: 1,
                "& .MuiToggleButton-root.Mui-focusVisible": {
                  outline: `2px solid ${alpha("#2f5b9a", 0.85)}`,
                  outlineOffset: 2
                }
              }}
              value={selectedLeague}
            >
              {leagueOptions.map((league) => (
                <ToggleButton key={league} value={league}>
                  {leagueLabels[league]}{" "}
                  {league === "ALL"
                    ? data.teams.length
                    : data.teams.filter((team) => team.league === league).length}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Stack>
        </Paper>

        {refreshError ? (
          <Alert
            action={
              <Button
                color="inherit"
                disabled={isRefreshing}
                onClick={() => {
                  void refreshData(true);
                }}
                size="small"
              >
                Try again
              </Button>
            }
            severity="warning"
            variant="outlined"
          >
            Could not refresh feeds ({refreshError}). The board below is still showing the last good
            snapshot from {updatedAtFormatter.format(new Date(data.generatedAt))} ET, so nothing you see
            here is broken — it is just older than the current feed.
          </Alert>
        ) : null}

        <Box
          sx={{
            display: "grid",
            gap: 3,
            gridTemplateColumns: {
              xs: "1fr",
              xl: "minmax(0, 1.8fr) minmax(320px, 0.82fr)"
            }
          }}
        >
          <Box
            sx={{
              display: "grid",
              gap: 2.5,
              gridTemplateColumns: {
                xs: "1fr",
                md: "repeat(2, minmax(0, 1fr))"
              }
            }}
          >
            {visibleTeams.map((team) => (
              <TeamCard key={team.teamKey} team={team} />
            ))}

            {visibleTeams.length === 0 ? (
              <Paper
                sx={{
                  backgroundColor: alpha("#3a4a60", 0.04),
                  borderRadius: "8px",
                  gridColumn: { md: "1 / -1" },
                  p: 3,
                  textAlign: "center"
                }}
                variant="outlined"
              >
                <Typography component="h2" variant="h6">
                  {selectedLeague === "ALL"
                    ? "No teams on the board"
                    : `No ${leagueLabels[selectedLeague]} teams on the board`}
                </Typography>
                <Typography color="text.secondary" sx={{ lineHeight: 1.8, mt: 1 }} variant="body2">
                  {selectedLeague === "ALL"
                    ? "The latest snapshot did not include any tracked teams. Force a refresh to ask every source again."
                    : `The latest snapshot has ${data.teams.length} tracked team${data.teams.length === 1 ? "" : "s"} and none of them are in this league. Switch back to all feeds to see the rest.`}
                </Typography>
                <Button
                  disabled={isRefreshing}
                  onClick={() => {
                    if (selectedLeague === "ALL") {
                      void refreshData(true);
                    } else {
                      setSelectedLeague("ALL");
                    }
                  }}
                  sx={{ mt: 2 }}
                  variant="outlined"
                >
                  {selectedLeague === "ALL" ? "Force refresh" : "Show all leagues"}
                </Button>
              </Paper>
            ) : null}
          </Box>

          <Stack spacing={2.5}>
            <Paper sx={{ borderRadius: "8px", p: 2.25 }}>
              <Typography color="text.secondary" variant="overline">
                Attention queue
              </Typography>
              <Typography component="h2" sx={{ mt: 0.4 }} variant="h6">
                Feed health watchlist
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.75 }} variant="body2">
                Cached feeds and source issues stay visible here so you can spot data drift quickly.
              </Typography>

              <Stack divider={<Divider />} spacing={0} sx={{ mt: 1.75 }}>
                {attentionTeams.length > 0 ? (
                  attentionTeams.map((team) => (
                    <Stack key={team.teamKey} direction="row" justifyContent="space-between" spacing={1.5} sx={{ py: 1.25 }}>
                      <Box>
                        <Typography variant="subtitle2">
                          {trackedTeamMap.get(team.teamKey)?.shortName ?? team.displayName}
                        </Typography>
                        <Typography color="text.secondary" variant="body2">
                          {team.state === "source-error"
                            ? "Source error visible on card."
                            : "Serving cached data while upstream refresh catches up."}
                        </Typography>
                      </Box>
                      <Chip
                        label={team.state === "source-error" ? "Alert" : "Cached"}
                        size="small"
                        sx={{
                          alignSelf: "flex-start",
                          backgroundColor: alpha(team.state === "source-error" ? "#b3363a" : "#a86512", 0.16),
                          borderColor: alpha(team.state === "source-error" ? "#b3363a" : "#a86512", 0.3)
                        }}
                        variant="outlined"
                      />
                    </Stack>
                  ))
                ) : (
                  <Typography color="text.secondary" sx={{ py: 1.5 }} variant="body2">
                    All tracked feeds are fresh right now.
                  </Typography>
                )}
              </Stack>
            </Paper>

            <Paper sx={{ borderRadius: "8px", p: 2.25 }}>
              <Typography color="text.secondary" variant="overline">
                Source ladder
              </Typography>
              <Typography component="h2" sx={{ mt: 0.4 }} variant="h6">
                Data priority rules
              </Typography>

              <Stack spacing={1.4} sx={{ mt: 1.75 }}>
                <SourceRule
                  description="MLB Stats API, the NHL API and NBA endpoints own primary score and schedule responsibilities, with the ESPN public API filling gaps."
                  label="Official league feeds"
                />
                <SourceRule
                  description="MGoBlue schedule pages supply Michigan football, basketball and hockey kickoff times, venue and TV assignments."
                  label="School and team pages"
                />
                <SourceRule
                  description="The ESPN public API supplies fallback fixtures plus season context — record, standing, AP ranking and recent results — for every tracked team."
                  label="Fallback coverage"
                />
              </Stack>
            </Paper>

            <SourceHealthPanel health={data.sourceHealth ?? []} />

            <Paper sx={{ borderRadius: "8px", p: 2.25 }}>
              <Typography color="text.secondary" variant="overline">
                Operator notes
              </Typography>
              <Typography component="h2" sx={{ mt: 0.4 }} variant="h6">
                How to read the board
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1, lineHeight: 1.8 }} variant="body2">
                Treat the top summary row like Grafana stat panels, the attention queue like alerting, and the cards as per-team drill-down panels. Fresh-feed chips mean the source mix is healthy; cached-feed chips mean the last known good snapshot is still being shown while a provider catches up.
              </Typography>
              <Typography color="text.secondary" sx={{ lineHeight: 1.8, mt: 1.2 }} variant="body2">
                {staleTeams.length > 0
                  ? `${staleTeams.length} team${staleTeams.length === 1 ? "" : "s"} currently rely on cached data.`
                  : "No teams are currently relying on cached provider data."}
              </Typography>
            </Paper>
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}

function SummaryPanel({
  detail,
  icon,
  label,
  value
}: {
  detail: string;
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Paper
      sx={{
        backgroundColor: alpha("#3a4a60", 0.04),
        borderRadius: "8px",
        p: 2
      }}
      variant="outlined"
    >
      <Stack alignItems="center" direction="row" justifyContent="space-between">
        <Typography color="text.secondary" variant="overline">
          {label}
        </Typography>
        <Box sx={{ color: "primary.main", display: "grid", placeItems: "center" }}>{icon}</Box>
      </Stack>
      <Typography sx={{ fontFamily: "var(--font-mono)", mt: 1.4 }} variant="h3">
        {value}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
        {detail}
      </Typography>
    </Paper>
  );
}

function SourceRule({
  description,
  label
}: {
  description: string;
  label: string;
}) {
  return (
    <Paper
      sx={{
        backgroundColor: alpha("#3a4a60", 0.04),
        borderRadius: "8px",
        p: 1.6
      }}
      variant="outlined"
    >
      <Typography variant="subtitle2">{label}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.6, lineHeight: 1.7 }} variant="body2">
        {description}
      </Typography>
    </Paper>
  );
}
