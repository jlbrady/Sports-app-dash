"use client";

import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from "@mui/material";
import { startTransition, useEffect, useEffectEvent, useState } from "react";

import { FeaturedGame } from "@/components/board/featured-game";
import { Schedule } from "@/components/board/schedule";
import { TeamTile } from "@/components/board/team-tile";
import { isIdleSource, SourceHealthPanel } from "@/components/source-health-panel";
import { trackedTeamMap } from "@/config/tracked-teams";
import { boardNeedsRefresh } from "@/lib/sports/board-age";
import { featuredGame, LEAGUE_LABELS } from "@/lib/sports/board-view";
import type { DashboardLeague, DashboardPayload, DashboardTeam } from "@/lib/sports/types";

const updatedAtFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit"
});

const POLL_MS = 60_000;

const stateOrder: Record<DashboardTeam["state"], number> = {
  live: 0,
  upcoming: 1,
  "source-error": 2,
  "season-complete": 3
};

/**
 * The board: the live or next game first, this week's schedule with stream links, then every
 * tracked team at a glance. Feed health is a footnote here and never part of /system.
 */
export function DashboardShell({ initialData }: { initialData: DashboardPayload }) {
  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [league, setLeague] = useState<DashboardLeague | "ALL">("ALL");
  const [showFeeds, setShowFeeds] = useState(false);
  // Server render uses the board's own timestamp (stable markup); the browser ticks the clock.
  const [now, setNow] = useState(() => new Date(initialData.generatedAt));

  const refreshData = useEffectEvent(async (force = false) => {
    try {
      setIsRefreshing(true);
      const response = await fetch(force ? "/api/dashboard?force=1" : "/api/dashboard", {
        cache: "no-store"
      });
      if (!response.ok) {
        throw new Error(`Board request failed with ${response.status}`);
      }
      const nextData = (await response.json()) as DashboardPayload;
      startTransition(() => {
        setData(nextData);
        setRefreshError(null);
      });
    } catch (error) {
      setRefreshError(error instanceof Error ? error.message : "Unable to refresh the board");
    } finally {
      setIsRefreshing(false);
    }
  });

  useEffect(() => {
    setNow(new Date());
    // The server renders a cached board immediately; refresh at once if it is over a minute old.
    if (boardNeedsRefresh(initialData.generatedAt)) {
      void refreshData(false);
    }
    // Only on first open: later boards come from the poll below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const poll = window.setInterval(() => void refreshData(false), POLL_MS);
    const clock = window.setInterval(() => setNow(new Date()), 30_000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(clock);
    };
    // Mount once: refreshData is an effect event (a new function each render). Listing it
    // would restart the 60 s poll on every 30 s clock tick, so the poll would never fire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leagues = Array.from(new Set(data.teams.map((team) => team.league))) as DashboardLeague[];
  const teams = data.teams
    .filter((team) => league === "ALL" || team.league === league)
    .sort(
      (a, b) =>
        stateOrder[a.state] - stateOrder[b.state] ||
        (trackedTeamMap.get(a.teamKey)?.order ?? 99) - (trackedTeamMap.get(b.teamKey)?.order ?? 99)
    );
  const liveCount = data.teams.filter((team) => team.state === "live").length;
  const weekCount = data.teams.filter((team) => team.state === "upcoming").length + liveCount;
  const health = data.sourceHealth ?? [];
  const feedProblems = health.filter(
    (source) => source.status !== "ok" && !isIdleSource(source)
  );
  const updated = new Date(data.generatedAt);

  return (
    <Box
      aria-busy={isRefreshing}
      component="main"
      id="main-content"
      sx={{ px: { xs: 2, md: 3 }, py: { xs: 2.5, md: 3.5 } }}
    >
      <Box sx={{ display: "grid", gap: 2.5, marginInline: "auto", maxWidth: 1280 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          sx={{ alignItems: { sm: "flex-end" }, gap: 1.5, justifyContent: "space-between" }}
        >
          <Box>
            <Typography component="h1" sx={{ fontSize: { xs: "1.75rem", md: "2.1rem" } }} variant="h1">
              Game board
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75 }}>
              {liveCount > 0 ? `${liveCount} live now · ` : ""}
              {weekCount} game{weekCount === 1 ? "" : "s"} this week across New York, Boston and
              Michigan
            </Typography>
          </Box>
          <Stack aria-live="polite" direction="row" sx={{ alignItems: "center", gap: 1.5 }}>
            <Typography color="text.secondary" variant="body2">
              {Number.isNaN(updated.getTime())
                ? "Not updated yet"
                : `Updated ${updatedAtFormatter.format(updated)} ET`}
            </Typography>
            <Button
              disabled={isRefreshing}
              onClick={() => void refreshData(true)}
              size="small"
              startIcon={isRefreshing ? <CircularProgress color="inherit" size={14} /> : <RefreshRoundedIcon />}
              variant="outlined"
            >
              {isRefreshing ? "Refreshing" : "Refresh"}
            </Button>
          </Stack>
        </Stack>

        {refreshError ? (
          <Alert severity="warning">
            Couldn&apos;t refresh ({refreshError}). Showing the last board; it retries every minute.
          </Alert>
        ) : null}

        {data.teams.length === 0 ? (
          <Paper sx={{ p: 4, textAlign: "center" }} variant="outlined">
            <Typography variant="h6">No teams on the board</Typography>
            <Typography color="text.secondary" sx={{ mb: 2, mt: 1 }}>
              The board hasn&apos;t loaded any team yet.
            </Typography>
            <Button onClick={() => void refreshData(true)} startIcon={<RefreshRoundedIcon />} variant="contained">
              Refresh
            </Button>
          </Paper>
        ) : (
          <>
            <FeaturedGame now={now} team={featuredGame(data.teams)} />

            <Box aria-labelledby="board-controls-heading" component="section">
              <Typography component="h2" id="board-controls-heading" sx={visuallyHidden}>
                Filter by league
              </Typography>
              <ToggleButtonGroup
                aria-labelledby="board-controls-heading"
                exclusive
                onChange={(_, value) => value && setLeague(value)}
                size="small"
                sx={{ flexWrap: "wrap", gap: 0.75, "& .MuiToggleButton-root": { border: 1, borderColor: "divider", borderRadius: "999px !important", px: 1.75 } }}
                value={league}
              >
                <ToggleButton value="ALL">All teams</ToggleButton>
                {leagues.map((item) => (
                  <ToggleButton key={item} value={item}>
                    {LEAGUE_LABELS[item]}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <Schedule now={now} teams={teams} />

            <Box aria-labelledby="teams-heading" component="section">
              <Typography component="h2" id="teams-heading" sx={{ mb: 1.25 }} variant="h6">
                Teams
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gap: 2,
                  gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)", lg: "repeat(4, 1fr)" }
                }}
              >
                {teams.map((team) => (
                  <TeamTile key={team.teamKey} now={now} team={team} />
                ))}
              </Box>
            </Box>
          </>
        )}

        <Box component="footer" sx={{ pb: 2 }}>
          <Button
            aria-controls="board-feeds"
            aria-expanded={showFeeds}
            color="inherit"
            endIcon={<ExpandMoreRoundedIcon sx={{ transform: showFeeds ? "rotate(180deg)" : "none" }} />}
            onClick={() => setShowFeeds((open) => !open)}
            size="small"
            sx={{ color: "text.secondary" }}
          >
            {feedProblems.length === 0
              ? `Data feeds: all ${health.length} working`
              : `Data feeds: ${feedProblems.length} of ${health.length} need attention`}
          </Button>
          <Collapse id="board-feeds" in={showFeeds}>
            <Box sx={{ mt: 1 }}>
              <SourceHealthPanel health={health} />
            </Box>
          </Collapse>
        </Box>
      </Box>
    </Box>
  );
}

/** Screen-reader-only text. Pixel strings: in `sx`, a bare 1 would mean 100%. */
const visuallyHidden = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: "1px"
} as const;
