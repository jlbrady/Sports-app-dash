import { Box, Paper, Stack, Typography } from "@mui/material";

import { Sparkline } from "@/components/system/sparkline";
import { StatusDot } from "@/components/system/status";
import type { CheckStatus, SystemCheckDto, SystemHealthDto } from "@/lib/system/types";
import { STATUS_META, formatBytes, formatDuration, percent } from "@/lib/system/view";

interface Tile {
  label: string;
  value: string;
  detail: string;
  status: CheckStatus;
  values: (number | null | undefined)[];
  max?: number;
  threshold?: number;
  chartLabel: string;
}

/**
 * The server at a glance: each tile is a check's status plus 24 h of history from the host
 * agent (10-minute buckets). Figures are the backend's; the tile only lays them out.
 */
export function MetricTiles({ system }: { system: SystemHealthDto }) {
  const host = system.host ?? {};
  const series = system.series ?? [];
  const byId = new Map<string, SystemCheckDto>(system.checks.map((c) => [c.id, c]));
  const status = (id: string): CheckStatus => byId.get(id)?.status ?? "unknown";
  const cpu = host.cpu ?? {};
  const memory = host.memory ?? {};
  const disk = host.disk ?? {};
  const forecast = system.disk_forecast ?? {};
  const days = forecast.days_until_full;

  const tiles: Tile[] = [
    {
      label: "CPU",
      value: cpu.busy_percent === undefined ? "—" : `${Math.round(cpu.busy_percent)}%`,
      detail: `${byId.get("cpu")?.summary ?? "—"} · load ${cpu.load_1 ?? "—"} / ${cpu.load_5 ?? "—"} / ${cpu.load_15 ?? "—"}`,
      status: worstOf(status("cpu"), status("system_processes")),
      values: series.map((p) => p.cpu_percent),
      max: 100,
      threshold: 75,
      chartLabel: "CPU busy percent, last 24 hours"
    },
    {
      label: "Memory",
      value: formatBytes(memory.available_bytes),
      detail: `available of ${formatBytes(memory.total_bytes)} (${percent(memory.available_bytes, memory.total_bytes) ?? "—"}%)`,
      status: status("memory"),
      values: series.map((p) => p.memory_available_percent),
      max: 100,
      threshold: 15,
      chartLabel: "Memory available percent, last 24 hours"
    },
    {
      label: "Disk free",
      value: formatBytes(disk.free_bytes),
      detail:
        `of ${formatBytes(disk.total_bytes)}` +
        (forecast.bytes_per_day !== null && forecast.bytes_per_day !== undefined
          ? ` · ${formatBytes(forecast.bytes_per_day)}/day`
          : "") +
        (days !== null && days !== undefined ? ` · full in ~${Math.round(days)} days` : ""),
      status: status("disk"),
      values: series.map((p) => p.disk_free_bytes),
      max: disk.total_bytes,
      chartLabel: "Disk free bytes, last 24 hours"
    },
    {
      label: "System log",
      value: host.logs?.lines === undefined ? "—" : `${host.logs.lines.toLocaleString()}`,
      detail: `lines in 5 min · ${host.logs?.error_lines ?? 0} errors · uptime ${formatDuration(host.host?.uptime_seconds)}`,
      status: status("system_log"),
      values: series.map((p) => p.log_lines),
      threshold: 3000,
      chartLabel: "System journal lines per 5 minutes, last 24 hours"
    }
  ];

  return (
    <Box
      component="section"
      aria-label="Server metrics"
      sx={{
        display: "grid",
        gap: 1.5,
        gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }
      }}
    >
      {tiles.map((tile) => {
        const meta = STATUS_META[tile.status];
        return (
          <Paper key={tile.label} sx={{ minWidth: 0, p: 2 }}>
            <Stack direction="row" sx={{ alignItems: "center", gap: 0.9, justifyContent: "space-between" }}>
              <Typography color="text.secondary" variant="overline" sx={{ lineHeight: 1.4 }}>
                {tile.label}
              </Typography>
              <StatusDot status={tile.status} />
            </Stack>
            <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "1.6rem", fontWeight: 600, lineHeight: 1.2 }}>
              {tile.value}
            </Typography>
            <Typography color="text.secondary" sx={{ display: "block", minHeight: 34, mt: 0.25 }} variant="caption">
              {tile.detail}
            </Typography>
            <Box sx={{ mt: 1 }}>
              <Sparkline
                color={meta.color}
                label={tile.chartLabel}
                max={tile.max}
                threshold={tile.threshold}
                values={tile.values}
              />
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}

function worstOf(a: CheckStatus, b: CheckStatus): CheckStatus {
  const rank = { ok: 0, unknown: 1, warn: 2, critical: 3 };
  return rank[a] >= rank[b] ? a : b;
}
