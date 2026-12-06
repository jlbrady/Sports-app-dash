"use client";

import {
  Box,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";

import { Section } from "@/components/research/section";
import { SortableHeader, useTableSort } from "@/components/sortable";
import { StatusPill } from "@/components/system/status";
import type { SystemHealthDto } from "@/lib/system/types";
import { formatBytes, formatDuration } from "@/lib/system/view";
import { zoneLabel } from "@/lib/time-zone";
import { useTimeZone } from "@/components/time-zone";

const mono = { fontFamily: "var(--font-mono)" } as const;

/** Busiest processes over the host agent's last minute; a non-container one is a red flag. */
export function ProcessesPanel({ system }: { system: SystemHealthDto }) {
  const { rows, sort, onSort } = useTableSort(system.host?.top_processes ?? [], {
    process: (p) => p.name,
    runs: (p) => p.container ?? "host system",
    cpu: (p) => p.cpu_percent,
    memory: (p) => p.rss_bytes
  });
  const head = { sort, onSort };
  return (
    <Section
      description="Share of the whole machine over the last minute. The API and runner run in containers; a busy system process usually means a fault."
      flush
      title="Busiest processes"
    >
      <TableContainer sx={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <SortableHeader id="process" {...head}>Process</SortableHeader>
              <SortableHeader id="runs" {...head}>Runs in</SortableHeader>
              <SortableHeader align="right" id="cpu" {...head}>CPU</SortableHeader>
              <SortableHeader align="right" id="memory" {...head}>Memory</SortableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={`${p.pid}`}>
                <TableCell sx={mono}>
                  {p.name} <Typography color="text.secondary" component="span" variant="caption">({p.pid})</Typography>
                </TableCell>
                <TableCell>
                  {p.container ?? (
                    <Typography color={p.cpu_percent >= 25 ? "warning.main" : "text.secondary"} component="span" variant="body2">
                      host system
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right" sx={mono}>{p.cpu_percent.toFixed(1)}%</TableCell>
                <TableCell align="right" sx={mono}>{formatBytes(p.rss_bytes)}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>Not reported yet (needs two host samples).</TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </TableContainer>
    </Section>
  );
}

type ContainerRow =
  | { kind: "container"; id: string; name: string; state: string; ok: boolean; upSeconds: number | null; restarts: number }
  | { kind: "service"; id: string; name: string; state: string; ok: boolean; upSeconds: null; restarts: null };

export function ContainersPanel({ system }: { system: SystemHealthDto }) {
  const now = Date.parse(system.generated_at ?? "") || Date.now();
  const rowsIn: ContainerRow[] = [
    ...(system.host?.containers ?? []).map((c): ContainerRow => {
      const started = c.started_at ? Date.parse(c.started_at) : NaN;
      return {
        kind: "container",
        id: c.name, // unique; two containers can share a compose service name
        name: c.service ?? c.name,
        state: c.oom_killed ? "out of memory" : (c.state ?? "unknown"),
        ok: Boolean(c.running && !c.oom_killed),
        upSeconds: c.running && Number.isFinite(started) ? (now - started) / 1000 : null,
        restarts: c.restart_count ?? 0
      };
    }),
    ...Object.entries(system.host?.services ?? {}).map(
      ([name, state]): ContainerRow => ({ kind: "service", id: name, name, state, ok: state === "active", upSeconds: null, restarts: null })
    )
  ];
  const { rows, sort, onSort } = useTableSort(rowsIn, {
    name: (r) => r.name,
    state: (r) => r.state,
    up: (r) => r.upSeconds,
    restarts: (r) => r.restarts
  });
  const head = { sort, onSort };
  return (
    <Section description="Docker containers and the system services they depend on." flush title="Containers and services">
      <TableContainer sx={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <SortableHeader id="name" {...head}>Name</SortableHeader>
              <SortableHeader id="state" {...head}>State</SortableHeader>
              <SortableHeader align="right" id="up" {...head}>Up for</SortableHeader>
              <SortableHeader align="right" id="restarts" {...head}>Restarts</SortableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={`${r.kind}:${r.id}`}>
                <TableCell sx={mono}>{r.name}</TableCell>
                <TableCell>
                  <StatusPill label={r.state} status={r.ok ? "ok" : "critical"} />
                </TableCell>
                <TableCell align="right" sx={r.kind === "container" ? mono : undefined}>
                  {r.kind === "service" ? "system service" : r.upSeconds !== null ? formatDuration(r.upSeconds) : "—"}
                </TableCell>
                <TableCell align="right" sx={mono}>{r.restarts ?? "—"}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>Not reported.</TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </TableContainer>
    </Section>
  );
}

const SEGMENTS = [
  { key: "db", label: "Database", color: "#3b5b92" },
  { key: "raw", label: "Raw provider archives", color: "#6c8cc2" },
  { key: "logs", label: "Derived & normalized logs", color: "#9cb3d9" },
  { key: "backups", label: "Deploy backups", color: "#b48a3c" },
  { key: "other", label: "System, Docker and other", color: "#a3acb8" }
] as const;

/** Where the disk goes: the 2026-11-19 outage was 19 GB of unrotated logs and 14 GB of backups. */
export function StoragePanel({ system }: { system: SystemHealthDto }) {
  const disk = system.host?.disk ?? {};
  const storage = system.host?.storage ?? {};
  const total = disk.total_bytes ?? 0;
  const used = disk.used_bytes ?? (total && disk.free_bytes !== undefined ? total - disk.free_bytes : 0);
  const db = (storage.research_db_bytes ?? 0) + (storage.research_db_wal_bytes ?? 0);
  const raw = storage.raw_bytes ?? 0;
  const logs = (storage.derived_bytes ?? 0) + (storage.normalized_bytes ?? 0);
  const backups = storage.backups_bytes ?? 0;
  const values: Record<string, number> = { db, raw, logs, backups, other: Math.max(0, used - db - raw - logs - backups) };
  const forecast = system.disk_forecast ?? {};
  const docker = system.host?.docker_disk ?? {};

  return (
    <Section
      description={
        forecast.bytes_per_day !== null && forecast.bytes_per_day !== undefined
          ? `Net growth ${formatBytes(forecast.bytes_per_day)}/day (database ${formatBytes(forecast.database_bytes_per_day)}/day) over the last ${forecast.window_hours} h.`
          : "Growth rate appears after 12 hours of history (deploy backups make shorter windows misleading)."
      }
      title="Disk usage"
    >
      {total ? (
        <>
          <Box
            aria-label={`Disk: ${formatBytes(used)} used of ${formatBytes(total)}`}
            role="img"
            sx={{ borderRadius: 1, display: "flex", height: 18, overflow: "hidden", backgroundColor: "rgba(31,122,77,0.12)" }}
          >
            {SEGMENTS.map((s) => (
              <Box
                key={s.key}
                sx={{ backgroundColor: s.color, width: `${(100 * values[s.key]) / total}%` }}
                title={`${s.label}: ${formatBytes(values[s.key])}`}
              />
            ))}
          </Box>
          <Box
            component="ul"
            sx={{
              display: "grid",
              gap: 0.75,
              gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
              listStyle: "none",
              m: 0,
              mt: 1.5,
              p: 0
            }}
          >
            {SEGMENTS.map((s) => (
              <Legend color={s.color} key={s.key} label={s.label} value={formatBytes(values[s.key])} />
            ))}
            <Legend color="rgba(31,122,77,0.35)" label="Free" value={formatBytes(disk.free_bytes)} />
          </Box>
          {Object.keys(docker).length ? (
            <Typography color="text.secondary" sx={{ display: "block", mt: 1.25 }} variant="caption">
              Docker: {Object.entries(docker).map(([k, v]) => `${k} ${v.size ?? "?"} (reclaimable ${v.reclaimable ?? "?"})`).join(" · ")}
            </Typography>
          ) : null}
        </>
      ) : (
        <Typography color="text.secondary" variant="body2">Not reported.</Typography>
      )}
    </Section>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <Stack component="li" direction="row" sx={{ alignItems: "center", gap: 1, justifyContent: "space-between" }}>
      <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
        <Box sx={{ backgroundColor: color, borderRadius: 0.5, height: 10, width: 10 }} />
        <Typography variant="body2">{label}</Typography>
      </Stack>
      <Typography sx={mono} variant="body2">{value}</Typography>
    </Stack>
  );
}

/** Provider request allowances: the runner's rolling window and Owls' monthly quota. */
export function BudgetPanel({ system }: { system: SystemHealthDto }) {
  const zone = useTimeZone();
  const budget = system.request_budget ?? {};
  const windows = Object.entries(budget.windows ?? {});
  const monthly = budget.owls_monthly_remaining;
  const reserve = budget.owls_monthly_reserve ?? 9000;
  const hours = budget.window_seconds ? Math.round(budget.window_seconds / 3600) : null;

  return (
    <Section
      description={
        hours
          ? `The runner's own allowance per ${hours} h window${budget.window_resets_at ? `, resetting ${new Date(budget.window_resets_at).toLocaleTimeString("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" })} ${zoneLabel(zone, new Date(budget.window_resets_at))}` : ""}, and Owls Insight's monthly quota.`
          : "The runner's allowance per window and Owls Insight's monthly quota."
      }
      title="Request budget"
    >
      <Stack spacing={1.5}>
        {windows.map(([provider, w]) => (
          <Box key={provider}>
            <Stack direction="row" sx={{ justifyContent: "space-between" }}>
              <Typography variant="body2">{provider}</Typography>
              <Typography sx={mono} variant="body2">
                {w.spent.toLocaleString()} / {w.limit.toLocaleString()} ({w.used_percent}%)
              </Typography>
            </Stack>
            <LinearProgress
              color={w.used_percent >= 90 ? "error" : w.used_percent >= 70 ? "warning" : "primary"}
              sx={{ borderRadius: 1, height: 6, mt: 0.5 }}
              value={Math.min(100, w.used_percent)}
              variant="determinate"
            />
          </Box>
        ))}
        <Box>
          <Stack direction="row" sx={{ justifyContent: "space-between" }}>
            <Typography variant="body2">Owls monthly quota left</Typography>
            <Typography sx={mono} variant="body2">{monthly === null || monthly === undefined ? "—" : monthly.toLocaleString()}</Typography>
          </Stack>
          <Typography color={budget.owls_throttled ? "error.main" : "text.secondary"} variant="caption">
            {budget.owls_throttled
              ? `Throttled: under the ${reserve.toLocaleString()} reserve, the runner reads one league per cycle.`
              : `Throttles below ${reserve.toLocaleString()}. Per-minute headroom ${budget.owls_minute_remaining ?? "—"}.`}
          </Typography>
        </Box>
      </Stack>
    </Section>
  );
}

/** The API's in-memory evaluation reports: a cold rebuild after a restart takes ~10 minutes. */
export function ApiPanel({ system }: { system: SystemHealthDto }) {
  const api = system.api ?? {};
  const reports = api.reports ?? [];
  const runner = system.pipeline?.runner ?? {};
  return (
    <Section description="The research API process, its cached reports, and the runner's cycle timing." flush title="API and runner">
      <TableContainer sx={{ overflowX: "auto" }}>
        <Table size="small">
          <TableBody>
            <Row label="API up for" value={formatDuration(api.uptime_seconds)} />
            <Row label="API version" value={api.version ?? "—"} />
            {reports.map((r) => (
              <Row
                key={`${r.name}-${r.age_seconds}`}
                label={`Report: ${r.name}`}
                value={
                  r.error
                    ? `failed: ${r.error}`
                    : r.state === "building"
                      ? "building (first build after a restart)"
                      : `ready, ${formatDuration(r.age_seconds)} old${r.last_build_seconds ? `, built in ${formatDuration(r.last_build_seconds)}` : ""}`
                }
              />
            ))}
            <Row label="Runner status" value={(runner.status ?? "unknown").replace(/_/g, " ")} />
            <Row
              label="Cycle time (median)"
              value={
                runner.cycle_seconds_median !== null && runner.cycle_seconds_median !== undefined
                  ? `${runner.cycle_seconds_median} s of a ${runner.interval_seconds ?? 60} s interval`
                  : "—"
              }
            />
            <Row
              label="Cycles"
              value={`${(runner.cycles_completed ?? 0).toLocaleString()} completed, ${(runner.cycles_failed ?? 0).toLocaleString()} failed`}
            />
          </TableBody>
        </Table>
      </TableContainer>
    </Section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <TableRow>
      <TableCell sx={{ color: "text.secondary", width: "40%" }}>{label}</TableCell>
      <TableCell sx={{ overflowWrap: "anywhere" }}>{value}</TableCell>
    </TableRow>
  );
}
