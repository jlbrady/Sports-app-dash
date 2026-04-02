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
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";
import { startTransition, useEffect, useEffectEvent, useState } from "react";

import { TeamCard } from "@/components/team-card";
import { trackedTeamMap } from "@/config/tracked-teams";
import {
  buildDefaultSelectedTeamKeys,
  buildDefaultTeamOrder,
  parseStoredTeamKeys,
  reconcileSelectedTeamKeys,
  reconcileTeamOrder,
  reorderVisibleTeamKeys
} from "@/lib/dashboard/board-preferences";
import type { DashboardLeague, DashboardPayload, DashboardTeam, TeamKey } from "@/lib/sports/types";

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
  NCAAMB: "NCAA Basketball",
  NCAAH: "NCAA Hockey"
};

const TEAM_SELECTION_STORAGE_KEY = "silly-sports-dash.selected-teams.v1";
const TEAM_ORDER_STORAGE_KEY = "silly-sports-dash.team-order.v1";

export function DashboardShell({ initialData }: { initialData: DashboardPayload }) {
  const initialTeamKeys = initialData.teams.map((team) => team.teamKey);
  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [selectedLeague, setSelectedLeague] = useState<DashboardLeague | "ALL">("ALL");
  const [searchInputValue, setSearchInputValue] = useState("");
  const [selectedTeamKeys, setSelectedTeamKeys] = useState<TeamKey[]>(() =>
    buildDefaultSelectedTeamKeys(initialTeamKeys)
  );
  const [teamOrder, setTeamOrder] = useState<TeamKey[]>(() => buildDefaultTeamOrder(initialTeamKeys));
  const [draggedTeamKey, setDraggedTeamKey] = useState<TeamKey | null>(null);
  const [dropTargetTeamKey, setDropTargetTeamKey] = useState<TeamKey | null>(null);
  const [hasHydratedPreferences, setHasHydratedPreferences] = useState(false);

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
    const intervalId = window.setInterval(() => {
      void refreshData(false);
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, [refreshData]);

  useEffect(() => {
    const availableKeys = data.teams.map((team) => team.teamKey);

    if (!hasHydratedPreferences) {
      const storedSelectedKeys = parseStoredTeamKeys(
        window.localStorage.getItem(TEAM_SELECTION_STORAGE_KEY)
      );
      const storedTeamOrder = parseStoredTeamKeys(window.localStorage.getItem(TEAM_ORDER_STORAGE_KEY));

      if (storedSelectedKeys) {
        setSelectedTeamKeys(reconcileSelectedTeamKeys(storedSelectedKeys, availableKeys));
      }

      if (storedTeamOrder) {
        setTeamOrder(reconcileTeamOrder(storedTeamOrder, availableKeys));
      }

      setHasHydratedPreferences(true);
      return;
    }

    setSelectedTeamKeys((current) => reconcileSelectedTeamKeys(current, availableKeys));
    setTeamOrder((current) => reconcileTeamOrder(current, availableKeys));
  }, [data.teams, hasHydratedPreferences]);

  useEffect(() => {
    if (!hasHydratedPreferences) {
      return;
    }

    window.localStorage.setItem(TEAM_SELECTION_STORAGE_KEY, JSON.stringify(selectedTeamKeys));
    window.localStorage.setItem(TEAM_ORDER_STORAGE_KEY, JSON.stringify(teamOrder));
  }, [hasHydratedPreferences, selectedTeamKeys, teamOrder]);

  const availableTeamsByKey = new Map(data.teams.map((team) => [team.teamKey, team]));
  const availableTeamKeys = data.teams.map((team) => team.teamKey);
  const selectedTeamKeySet = new Set(selectedTeamKeys);
  const selectedTeams = teamOrder
    .filter((teamKey) => selectedTeamKeySet.has(teamKey))
    .map((teamKey) => availableTeamsByKey.get(teamKey))
    .filter((team): team is DashboardTeam => Boolean(team));

  const liveTeams = selectedTeams.filter((team) => team.state === "live");
  const upcomingTeams = selectedTeams.filter((team) => team.state === "upcoming");
  const staleTeams = selectedTeams.filter((team) => team.sourceStatus === "stale");
  const attentionTeams = selectedTeams.filter(
    (team) => team.sourceStatus === "stale" || team.state === "source-error"
  );

  const leagueOptions = [
    "ALL" as const,
    ...(Array.from(new Set(data.teams.map((team) => team.league))) as DashboardLeague[])
  ];

  const visibleTeamKeys = teamOrder.filter((teamKey) => {
    if (!selectedTeamKeySet.has(teamKey)) {
      return false;
    }

    const team = availableTeamsByKey.get(teamKey);

    if (!team) {
      return false;
    }

    return selectedLeague === "ALL" || team.league === selectedLeague;
  });
  const visibleTeams = visibleTeamKeys
    .map((teamKey) => availableTeamsByKey.get(teamKey))
    .filter((team): team is DashboardTeam => Boolean(team));
  const addableTeams = teamOrder
    .filter((teamKey) => !selectedTeamKeySet.has(teamKey))
    .map((teamKey) => availableTeamsByKey.get(teamKey))
    .filter((team): team is DashboardTeam => Boolean(team));
  const defaultSelectedTeamKeys = buildDefaultSelectedTeamKeys(availableTeamKeys);

  return (
    <Box component="main" sx={{ px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      <Box sx={{ display: "grid", gap: 3, marginInline: "auto", maxWidth: 1600 }}>
        <Paper
          sx={{
            borderRadius: 7,
            isolation: "isolate",
            overflow: "visible",
            p: { xs: 2.5, md: 3.5 },
            position: "relative"
          }}
        >
          <Box
            sx={{
              background:
                "radial-gradient(circle at 20% 0%, rgba(125, 196, 255, 0.22), transparent 42%), radial-gradient(circle at 100% 12%, rgba(255, 180, 84, 0.12), transparent 28%)",
              borderRadius: "inherit",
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
                variant="contained"
              >
                {isRefreshing ? "Refreshing feeds..." : "Force refresh"}
              </Button>

              <Paper
                sx={{
                  backgroundColor: alpha("#07111f", 0.64),
                  borderRadius: 4,
                  minWidth: 280,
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
                  Manual refresh bypasses the in-memory cache and asks every upstream source for a fresh read.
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
              detail={`Showing ${selectedTeams.length} of ${data.teams.length} tracked teams.`}
              icon={<DashboardRoundedIcon />}
              label="Visible teams"
              value={String(selectedTeams.length)}
            />
            <SummaryPanel
              detail={attentionTeams.length > 0 ? "Cached or degraded sources need attention." : "Every source is reporting cleanly."}
              icon={attentionTeams.length > 0 ? <WarningAmberRoundedIcon /> : <AutoGraphRoundedIcon />}
              label="Feed health"
              value={
                selectedTeams.length > 0
                  ? `${selectedTeams.length - attentionTeams.length}/${selectedTeams.length}`
                  : "0/0"
              }
            />
          </Box>
        </Paper>

        <Paper sx={{ borderRadius: 5, p: 2.25 }}>
          <Stack gap={2.25}>
            <Stack direction={{ xs: "column", xl: "row" }} gap={2.5} justifyContent="space-between">
              <Box sx={{ maxWidth: 660 }}>
                <Typography color="text.secondary" variant="overline">
                  Board controls
                </Typography>
                <Typography sx={{ mt: 0.4 }} variant="h6">
                  Search teams, trim the board, and drag cards into your own order
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: 620 }} variant="body2">
                  Add hidden teams from the search bar, remove any card from the active board, and keep your preferred ranking pinned between refreshes.
                </Typography>
              </Box>

              <Autocomplete
                clearOnBlur={false}
                fullWidth
                getOptionLabel={(option) => option.displayName}
                isOptionEqualToValue={(option, value) => option.teamKey === value.teamKey}
                noOptionsText="Every tracked team is already on the board."
                onChange={(_, nextTeam) => {
                  if (!nextTeam) {
                    return;
                  }

                  setSelectedTeamKeys((current) =>
                    current.includes(nextTeam.teamKey) ? current : [...current, nextTeam.teamKey]
                  );
                  setSearchInputValue("");
                }}
                onInputChange={(_, nextValue) => {
                  setSearchInputValue(nextValue);
                }}
                options={addableTeams}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    helperText={
                      addableTeams.length > 0
                        ? "Search by city or team name to add another card."
                        : "All tracked teams are already visible."
                    }
                    label="Add a team"
                    placeholder="Search Mets, Nets, Islanders..."
                  />
                )}
                renderOption={(props, option) => {
                  const trackedTeam = trackedTeamMap.get(option.teamKey);

                  return (
                    <Box component="li" {...props}>
                      <Box>
                        <Typography variant="subtitle2">
                          {trackedTeam?.shortName ?? option.displayName}
                        </Typography>
                        <Typography color="text.secondary" variant="body2">
                          {option.displayName} - {leagueLabels[option.league]}
                        </Typography>
                      </Box>
                    </Box>
                  );
                }}
                sx={{ maxWidth: { xl: 460 }, width: "100%" }}
                value={null}
                inputValue={searchInputValue}
              />
            </Stack>

            <Stack direction={{ xs: "column", xl: "row" }} gap={2} justifyContent="space-between">
              <Stack gap={1}>
                <Typography color="text.secondary" variant="caption">
                  Active board
                </Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
                  {selectedTeams.length > 0 ? (
                    selectedTeams.map((team) => (
                      <Chip
                        key={team.teamKey}
                        label={trackedTeamMap.get(team.teamKey)?.shortName ?? team.displayName}
                        onDelete={() => {
                          setSelectedTeamKeys((current) =>
                            current.filter((teamKey) => teamKey !== team.teamKey)
                          );
                        }}
                        variant="outlined"
                      />
                    ))
                  ) : (
                    <Typography color="text.secondary" sx={{ py: 0.25 }} variant="body2">
                      No teams are currently pinned. Use the search bar above to add cards back in.
                    </Typography>
                  )}
                </Stack>
              </Stack>

              <Stack gap={1.25} sx={{ alignItems: { xl: "flex-end" } }}>
                <Button
                  onClick={() => {
                    setSelectedLeague("ALL");
                    setSelectedTeamKeys(defaultSelectedTeamKeys);
                    setTeamOrder(buildDefaultTeamOrder(availableTeamKeys));
                  }}
                  variant="outlined"
                >
                  Restore defaults
                </Button>

                <ToggleButtonGroup
                  exclusive
                  onChange={(_, nextValue: DashboardLeague | "ALL" | null) => {
                    if (nextValue) {
                      setSelectedLeague(nextValue);
                    }
                  }}
                  sx={{ alignSelf: { xl: "flex-end" }, flexWrap: "wrap", gap: 1 }}
                  value={selectedLeague}
                >
                  {leagueOptions.map((league) => (
                    <ToggleButton key={league} value={league}>
                      {leagueLabels[league]}{" "}
                      {league === "ALL"
                        ? selectedTeams.length
                        : selectedTeams.filter((team) => team.league === league).length}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Stack>
            </Stack>

            <Typography color="text.secondary" variant="body2">
              Drag any visible card to reprioritize it. Your active teams and card order stay saved in this browser.
            </Typography>
          </Stack>
        </Paper>

        {refreshError ? (
          <Alert severity="warning" variant="filled">
            Refresh issue: {refreshError}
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
            {visibleTeams.length > 0 ? (
              visibleTeams.map((team) => (
                <Box
                  draggable={visibleTeams.length > 1}
                  key={team.teamKey}
                  onDragEnd={() => {
                    setDraggedTeamKey(null);
                    setDropTargetTeamKey(null);
                  }}
                  onDragOver={(event) => {
                    if (!draggedTeamKey || draggedTeamKey === team.teamKey) {
                      return;
                    }

                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";

                    if (dropTargetTeamKey !== team.teamKey) {
                      setDropTargetTeamKey(team.teamKey);
                    }
                  }}
                  onDragStart={(event) => {
                    setDraggedTeamKey(team.teamKey);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", team.teamKey);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();

                    const activeTeamKey = (draggedTeamKey ??
                      event.dataTransfer.getData("text/plain")) as TeamKey;

                    setTeamOrder((current) =>
                      reorderVisibleTeamKeys(current, visibleTeamKeys, activeTeamKey, team.teamKey)
                    );
                    setDraggedTeamKey(null);
                    setDropTargetTeamKey(null);
                  }}
                  sx={{
                    cursor: visibleTeams.length > 1 ? (draggedTeamKey === team.teamKey ? "grabbing" : "grab") : "default",
                    opacity: draggedTeamKey === team.teamKey ? 0.72 : 1,
                    outline: dropTargetTeamKey === team.teamKey ? `1px solid ${alpha("#7dc4ff", 0.5)}` : "none",
                    outlineOffset: 6,
                    transform:
                      draggedTeamKey === team.teamKey
                        ? "scale(0.985)"
                        : dropTargetTeamKey === team.teamKey
                          ? "translateY(-4px)"
                          : "none",
                    transition: "transform 160ms ease, opacity 160ms ease, outline-color 160ms ease",
                    "& > *": {
                      height: "100%"
                    }
                  }}
                >
                  <TeamCard team={team} />
                </Box>
              ))
            ) : (
              <Paper
                sx={{
                  borderRadius: 5,
                  gridColumn: "1 / -1",
                  p: 3
                }}
              >
                <Typography color="text.secondary" variant="overline">
                  Empty board
                </Typography>
                <Typography sx={{ mt: 0.4 }} variant="h6">
                  No teams match the current setup
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 0.8, lineHeight: 1.8 }} variant="body2">
                  Add another team from the search bar above or switch the league filter back to All feeds.
                </Typography>
              </Paper>
            )}
          </Box>

          <Stack spacing={2.5}>
            <Paper sx={{ borderRadius: 5, p: 2.25 }}>
              <Typography color="text.secondary" variant="overline">
                Attention queue
              </Typography>
              <Typography sx={{ mt: 0.4 }} variant="h6">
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
                          backgroundColor: alpha(team.state === "source-error" ? "#ff6b7a" : "#ffb454", 0.16),
                          borderColor: alpha(team.state === "source-error" ? "#ff6b7a" : "#ffb454", 0.3)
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

            <Paper sx={{ borderRadius: 5, p: 2.25 }}>
              <Typography color="text.secondary" variant="overline">
                Source ladder
              </Typography>
              <Typography sx={{ mt: 0.4 }} variant="h6">
                Data priority rules
              </Typography>

              <Stack spacing={1.4} sx={{ mt: 1.75 }}>
                <SourceRule
                  description="MLB, NBA, and NHL APIs own primary score and schedule responsibilities."
                  label="Official league feeds"
                />
                <SourceRule
                  description="Michigan team pages backfill watch assignments and college schedule details."
                  label="School and team pages"
                />
                <SourceRule
                  description="ESPN only fills gaps when first-party sources leave score or timing holes."
                  label="Fallback coverage"
                />
              </Stack>
            </Paper>

            <Paper sx={{ borderRadius: 5, p: 2.25 }}>
              <Typography color="text.secondary" variant="overline">
                Operator notes
              </Typography>
              <Typography sx={{ mt: 0.4 }} variant="h6">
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
        backgroundColor: alpha("#07111f", 0.68),
        borderRadius: 4,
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
      <Typography sx={{ fontFamily: "var(--font-mono)", lineHeight: 1.08, mt: 1.4 }} variant="h3">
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
        backgroundColor: alpha("#07111f", 0.6),
        borderRadius: 4,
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
