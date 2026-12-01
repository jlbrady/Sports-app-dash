import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CheckGroups } from "@/components/system/check-groups";
import { MetricTiles } from "@/components/system/metric-tiles";
import { OverviewBanner } from "@/components/system/overview-banner";
import { PipelineFlow } from "@/components/system/pipeline-flow";
import { SystemSummaryCard } from "@/components/system/system-summary-card";
import type { ApiProbe, SystemCheckDto, SystemHealthDto } from "@/lib/system/types";
import {
  buildOverview,
  formatBytes,
  formatDuration,
  headerStatus,
  pipelineStages,
  unreachableBackendChecks,
  websiteChecks,
  worst
} from "@/lib/system/view";

const NOW = Date.parse("2026-12-01T12:00:00Z");
const okProbe: ApiProbe = { ok: true, status: 200, latencyMs: 180, error: null, checkedAt: "2026-12-01T12:00:00Z" };
const liveReport = { source: "python-api" as const, fetchedAt: "2026-12-01T11:59:50Z", error: null };
const build = { commit: "72cf198abcdef", region: "iad1", environment: "production" };
const healthyBoard = {
  sources: [
    { source: "mlb", status: "ok" as const, stale: false, parsedCount: 3, candidateCount: 3 },
    { source: "espn", status: "ok" as const, stale: false, parsedCount: 9, candidateCount: 9 }
  ],
  generatedAt: "2026-12-01T11:58:00Z",
  error: null
};

const check = (id: string, group: string, status: SystemCheckDto["status"], summary = "s"): SystemCheckDto => ({
  id,
  group,
  label: id,
  status,
  summary
});

describe("website checks", () => {
  it("are healthy when the API answers fast, the report is fresh and the feeds are fine", () => {
    const checks = websiteChecks({ probe: okProbe, report: liveReport, board: healthyBoard, build, now: NOW });
    expect(checks.map((c) => [c.id, c.status])).toEqual([
      ["website_api_probe", "ok"],
      ["website_report", "ok"],
      ["website_board", "ok"],
      ["website_build", "ok"]
    ]);
    expect(checks[3].summary).toBe("Commit 72cf198");
  });

  it("flag an unreachable API as critical and an old cached report as a warning", () => {
    const checks = websiteChecks({
      probe: { ok: false, status: null, latencyMs: null, error: "fetch failed", checkedAt: "x" },
      report: { source: "stale", fetchedAt: "2026-12-01T10:00:00Z", error: "System health: 502" },
      board: { sources: null, generatedAt: null, error: "timeout" },
      build: { commit: null, region: null, environment: null },
      now: NOW
    });
    const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
    expect(byId.website_api_probe.status).toBe("critical");
    expect(byId.website_report.status).toBe("warn");
    expect(byId.website_report.summary).toContain("2h 0m");
    expect(byId.website_board.status).toBe("unknown");
  });

  it("treat every Board feed failing as critical and some failing as a warning", () => {
    const failing = {
      ...healthyBoard,
      sources: healthyBoard.sources.map((s) => ({ ...s, status: "error" as const, error: "HTTP 500" }))
    };
    const all = websiteChecks({ probe: okProbe, report: liveReport, board: failing, build, now: NOW });
    expect(all.find((c) => c.id === "website_board")?.status).toBe("critical");

    const one = { ...healthyBoard, sources: [failing.sources[0], healthyBoard.sources[1]] };
    const some = websiteChecks({ probe: okProbe, report: liveReport, board: one, build, now: NOW });
    const board = some.find((c) => c.id === "website_board");
    expect(board?.status).toBe("warn");
    expect(board?.detail).toContain("mlb: HTTP 500");
  });

  it("do not count an empty off-season feed as a fault", () => {
    const offSeason = {
      ...healthyBoard,
      sources: [
        { source: "mlb", status: "degraded" as const, stale: false, parsedCount: 0, candidateCount: 0 },
        healthyBoard.sources[1]
      ]
    };
    const board = websiteChecks({ probe: okProbe, report: liveReport, board: offSeason, build, now: NOW }).find(
      (c) => c.id === "website_board"
    );
    expect(board?.status).toBe("ok");
    expect(board?.summary).toBe("1 of 2 feeds returning games");
    expect(board?.detail).toContain("No games listed (off-season or none scheduled): mlb.");
  });
});

describe("overview", () => {
  it("rolls up to the worst check and never shows unknown as healthy", () => {
    expect(worst(["ok", "unknown"])).toBe("unknown");
    expect(worst(["ok", "unknown", "warn"])).toBe("warn");
    expect(buildOverview([], []).status).toBe("unknown");

    const overview = buildOverview(
      [check("cpu", "Server", "critical"), check("disk", "Storage", "ok"), check("runner", "Data pipeline", "warn")],
      [check("website_build", "Website", "ok")]
    );
    expect(overview.status).toBe("critical");
    expect(overview.groups.map((g) => g.name)).toEqual(["Server", "Storage", "Data pipeline", "Website"]);
    expect(overview.attention.map((c) => c.id)).toEqual(["cpu", "runner"]);
    expect(overview.counts).toEqual({ ok: 2, warn: 1, critical: 1, unknown: 0 });
  });

  it("maps checks onto the pipeline stage where they break", () => {
    const stages = pipelineStages([
      check("provider_kalshi_rest", "Data pipeline", "ok"),
      check("runner", "Data pipeline", "critical", "stale"),
      check("ingest_owls_insight", "Data pipeline", "warn"),
      check("api_process", "API", "ok"),
      check("website_api_probe", "Website", "ok")
    ]);
    expect(Object.fromEntries(stages.map((s) => [s.id, s.status]))).toEqual({
      providers: "ok",
      runner: "critical",
      database: "warn",
      api: "ok",
      website: "ok"
    });
    expect(stages[1].note).toBe("runner: stale");
  });

  it("reports a missing backend and an unreachable API", () => {
    expect(unreachableBackendChecks("boom")[0]).toMatchObject({ group: "API", status: "critical", detail: "boom" });
    expect(headerStatus(null, { ...okProbe, ok: false })).toBe("critical");
    expect(headerStatus(null, okProbe)).toBe("unknown");
  });

  it("formats bytes and durations", () => {
    expect(formatBytes(33_400_000_000)).toBe("33.4 GB");
    expect(formatBytes(512_000_000)).toBe("512 MB");
    expect(formatBytes(null)).toBe("—");
    expect(formatDuration(45)).toBe("45s");
    expect(formatDuration(3 * 86400 + 7200)).toBe("3d 2h");
  });
});

const system: SystemHealthDto = {
  status: "critical",
  generated_at: "2026-12-01T12:00:00Z",
  counts: { ok: 1, warn: 0, critical: 2, unknown: 0 },
  checks: [
    check("cpu", "Server", "critical", "100% busy (15-min average) on 1 vCPU"),
    check("system_processes", "Server", "warn", "rsyslogd at 52.0%"),
    check("disk", "Storage", "critical", "0.2 GB free of 50.9 GB")
  ],
  host: {
    cpu: { count: 1, busy_percent: 100, load_1: 2, load_5: 2, load_15: 2 },
    memory: { total_bytes: 2e9, available_bytes: 1e9 },
    disk: { total_bytes: 50.9e9, free_bytes: 0.2e9, used_bytes: 50.7e9 },
    logs: { lines: 300000, error_lines: 299000 }
  },
  series: [
    { at: "2026-12-01T11:40:00Z", cpu_percent: 100, disk_free_bytes: 0.3e9, memory_available_percent: 50, log_lines: 290000 },
    { at: "2026-12-01T11:50:00Z", cpu_percent: 100, disk_free_bytes: 0.2e9, memory_available_percent: 50, log_lines: 300000 }
  ],
  disk_forecast: { window_hours: 24, bytes_per_day: 2.3e9, days_until_full: 0.1 },
  pipeline: {},
  request_budget: {},
  api: {}
};

describe("System page components", () => {
  it("lead with the problem and name it", () => {
    const overview = buildOverview(system.checks, []);
    const banner = renderToStaticMarkup(createElement(OverviewBanner, { overview }));
    expect(banner).toContain("Something is broken");
    expect(banner).toContain("rsyslogd at 52.0%");
    expect(banner).toContain("2 critical");

    const tiles = renderToStaticMarkup(createElement(MetricTiles, { system }));
    expect(tiles).toContain("100%");
    expect(tiles).toContain("full in ~0 days");
    expect(tiles).toContain("300,000");

    const groups = renderToStaticMarkup(createElement(CheckGroups, { overview }));
    expect(groups).toMatch(/<details[^>]*open=""/);
    expect(groups).toContain("2 of 2 need attention");

    const flow = renderToStaticMarkup(createElement(PipelineFlow, { checks: system.checks, serverStatus: "critical" }));
    expect(flow).toContain("Database");
    expect(flow).toContain("disk: 0.2 GB free of 50.9 GB");
  });

  it("summarise on research pages and link to the System page", () => {
    const card = renderToStaticMarkup(createElement(SystemSummaryCard, { checks: system.checks, error: null }));
    expect(card).toContain('href="/system"');
    expect(card).toContain("3 of 3 checks need attention");
    const missing = renderToStaticMarkup(createElement(SystemSummaryCard, { checks: null, error: "502" }));
    expect(missing).toContain("health unknown");
  });
});
