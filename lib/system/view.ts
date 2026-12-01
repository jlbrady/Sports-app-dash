import type { SourceHealth } from "@/lib/sports/types";
import type { ResearchDataSource } from "@/lib/research/types";
import {
  GROUP_ORDER,
  type ApiProbe,
  type CheckStatus,
  type SystemCheckDto,
  type SystemHealthDto
} from "@/lib/system/types";

/**
 * Pure view logic for the System page. The backend judges the server, storage, pipeline,
 * budget and API; the website adds what only it can see — whether it can reach the API, how
 * old the copy it shows is, the Board's sports feeds and its own build — then everything is
 * rolled up the same way: worst check wins, and "unknown" is never shown as healthy.
 */

export const RANK: Record<CheckStatus, number> = { ok: 0, unknown: 1, warn: 2, critical: 3 };

export const STATUS_META: Record<
  CheckStatus,
  { label: string; headline: string; color: string; bg: string; fg: string }
> = {
  ok: { label: "Healthy", headline: "All systems healthy", color: "#1f7a4d", bg: "rgba(31, 122, 77, 0.1)", fg: "#14553a" },
  warn: { label: "Warning", headline: "Needs attention", color: "#a86512", bg: "rgba(168, 101, 18, 0.12)", fg: "#7a4708" },
  critical: { label: "Critical", headline: "Something is broken", color: "#b3363a", bg: "rgba(179, 54, 58, 0.1)", fg: "#8a2226" },
  unknown: { label: "Unknown", headline: "Health unknown", color: "#5f6b7a", bg: "rgba(95, 107, 122, 0.12)", fg: "#3d4652" }
};

/** API probe thresholds: Vercel to the droplet normally answers in well under a second. */
export const PROBE_WARN_MS = 2_500;
/** The System report itself: the page refreshes every 30 s, the API cache holds 15 s. */
export const REPORT_FRESH_MS = 120_000;
/** The Board's sports feeds are cached for five minutes; older than this means refreshes fail. */
export const BOARD_STALE_MS = 15 * 60_000;

export function worst(statuses: CheckStatus[]): CheckStatus {
  return statuses.reduce<CheckStatus>((acc, s) => (RANK[s] > RANK[acc] ? s : acc), "ok");
}

export interface BoardHealthInput {
  sources: SourceHealth[] | null;
  generatedAt: string | null;
  error: string | null;
}

export interface WebsiteInput {
  probe: ApiProbe;
  report: { source: ResearchDataSource; fetchedAt: string | null; error: string | null };
  board: BoardHealthInput;
  build: { commit: string | null; region: string | null; environment: string | null };
  now: number;
}

const check = (
  id: string,
  label: string,
  status: CheckStatus,
  summary: string,
  detail: string | null = null
): SystemCheckDto => ({ id, group: "Website", label, status, summary, detail });

export function websiteChecks({ probe, report, board, build, now }: WebsiteInput): SystemCheckDto[] {
  const checks: SystemCheckDto[] = [];

  checks.push(
    probe.ok
      ? check(
          "website_api_probe",
          "Website → API",
          (probe.latencyMs ?? 0) > PROBE_WARN_MS ? "warn" : "ok",
          `Reached the research API in ${probe.latencyMs} ms`,
          "A direct request from the website server, past every cache."
        )
      : check(
          "website_api_probe",
          "Website → API",
          "critical",
          "Can't reach the research API",
          probe.error
        )
  );

  const reportAge = report.fetchedAt ? Math.max(0, now - Date.parse(report.fetchedAt)) : null;
  checks.push(
    report.source === "unavailable"
      ? check("website_report", "System report", "critical", "The backend's health report is unavailable", report.error)
      : report.source === "stale" || reportAge === null || reportAge > REPORT_FRESH_MS
        ? check(
            "website_report",
            "System report",
            "warn",
            `Showing a copy ${reportAge === null ? "of unknown age" : formatDuration(reportAge / 1000)} old`,
            report.error
          )
        : check("website_report", "System report", "ok", `Fetched ${formatDuration(reportAge / 1000)} ago`)
  );

  if (!board.sources) {
    checks.push(
      check("website_board", "Board sports feeds", "unknown", "Board data not loaded", board.error)
    );
  } else {
    // The Board calls a feed "degraded" when it lists no games, which is normal off-season;
    // only a request error or a stale copy is a fault here.
    const failing = board.sources.filter((s) => s.status === "error");
    const erroring = board.sources.filter((s) => s.status !== "error" && (s.error || s.stale));
    const idle = board.sources.filter((s) => !s.error && !s.stale && s.status !== "error" && s.parsedCount === 0);
    const boardAge = board.generatedAt ? Math.max(0, now - Date.parse(board.generatedAt)) : null;
    const old = boardAge !== null && boardAge > BOARD_STALE_MS;
    const status: CheckStatus =
      failing.length === board.sources.length && failing.length > 0
        ? "critical"
        : failing.length || erroring.length || old
          ? "warn"
          : "ok";
    const problems = [...failing, ...erroring];
    checks.push(
      check(
        "website_board",
        "Board sports feeds",
        status,
        problems.length
          ? `${problems.length} of ${board.sources.length} feeds failing`
          : `${board.sources.length - idle.length} of ${board.sources.length} feeds returning games`,
        [
          problems.map((s) => `${s.source}: ${s.error ?? (s.stale ? "stale copy" : s.status)}`).join("; ") || null,
          idle.length ? `No games listed (off-season or none scheduled): ${idle.map((s) => s.source).join(", ")}.` : null,
          boardAge !== null ? `Board built ${formatDuration(boardAge / 1000)} ago.` : null
        ]
          .filter(Boolean)
          .join(" ") || null
      )
    );
  }

  checks.push(
    check(
      "website_build",
      "Website build",
      "ok",
      build.commit ? `Commit ${build.commit.slice(0, 7)}` : "Local build",
      [build.environment, build.region].filter(Boolean).join(" · ") || null
    )
  );

  return checks;
}

/** When the backend report is missing, the API group still has to say so. */
export function unreachableBackendChecks(error: string | null): SystemCheckDto[] {
  return [
    {
      id: "system_health_endpoint",
      group: "API",
      label: "System health endpoint",
      status: "critical",
      summary: "No health report from the backend",
      detail: error
    }
  ];
}

export interface SystemOverview {
  status: CheckStatus;
  counts: Record<CheckStatus, number>;
  checks: SystemCheckDto[];
  attention: SystemCheckDto[];
  groups: { name: string; status: CheckStatus; checks: SystemCheckDto[] }[];
}

export function buildOverview(backend: SystemCheckDto[], website: SystemCheckDto[]): SystemOverview {
  const checks = [...backend, ...website];
  const counts: Record<CheckStatus, number> = { ok: 0, warn: 0, critical: 0, unknown: 0 };
  for (const c of checks) counts[c.status] += 1;
  const names = [
    ...GROUP_ORDER,
    ...new Set(checks.map((c) => c.group).filter((g) => !(GROUP_ORDER as readonly string[]).includes(g)))
  ];
  const groups = names
    .map((name) => {
      const items = checks.filter((c) => c.group === name);
      return { name, status: worst(items.map((c) => c.status)), checks: items };
    })
    .filter((g) => g.checks.length > 0);
  const attention = checks
    .filter((c) => c.status !== "ok")
    .sort((a, b) => RANK[b.status] - RANK[a.status]);
  return {
    status: checks.length ? worst(checks.map((c) => c.status)) : "unknown",
    counts,
    checks,
    attention,
    groups
  };
}

/** Pipeline stages, in the order data flows; each takes the worst of its checks. */
export const PIPELINE_STAGES: { id: string; label: string; hint: string; match: (id: string) => boolean }[] = [
  {
    id: "providers",
    label: "Providers",
    hint: "Kalshi and Owls Insight",
    match: (id) => id.startsWith("provider_") || id === "owls_monthly"
  },
  {
    id: "runner",
    label: "Runner",
    hint: "Polls every minute",
    match: (id) => id === "runner" || id === "cycle_time" || id.startsWith("budget_")
  },
  {
    id: "database",
    label: "Database",
    hint: "Observations and trades",
    match: (id) => id.startsWith("ingest") || id === "database" || id === "database_files" || id === "disk"
  },
  {
    id: "api",
    label: "API",
    hint: "Research API over HTTPS",
    match: (id) => ["api_process", "reports", "tls", "system_health_endpoint"].includes(id)
  },
  {
    id: "website",
    label: "Website",
    hint: "This site",
    match: (id) => id.startsWith("website_")
  }
];

export function pipelineStages(checks: SystemCheckDto[]) {
  return PIPELINE_STAGES.map((stage) => {
    const items = checks.filter((c) => stage.match(c.id));
    const status = items.length ? worst(items.map((c) => c.status)) : "unknown";
    const issue = items.filter((c) => c.status !== "ok").sort((a, b) => RANK[b.status] - RANK[a.status])[0];
    return { ...stage, status, note: issue ? `${issue.label}: ${issue.summary}` : stage.hint };
  });
}

// -- formatting ---------------------------------------------------------------------------

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return "—";
  const abs = Math.abs(bytes);
  if (abs >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (abs >= 1e6) return `${(bytes / 1e6).toFixed(0)} MB`;
  if (abs >= 1e3) return `${(bytes / 1e3).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "—";
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
}

export function percent(part: number | null | undefined, whole: number | null | undefined): number | null {
  if (!part && part !== 0) return null;
  if (!whole) return null;
  return Math.round((1000 * part) / whole) / 10;
}

/** Status of a whole System report for the header dot: backend status, or critical if unreachable. */
export function headerStatus(system: SystemHealthDto | null, probe: ApiProbe): CheckStatus {
  if (!probe.ok) return "critical";
  return system?.status ?? "unknown";
}
