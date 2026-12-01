/**
 * `GET /api/v1/system/health` (backend `nfr.api.system`): end-to-end health judged into checks.
 * DTOs mirror the API; view models (below) are what components render.
 */

export type CheckStatus = "ok" | "warn" | "critical" | "unknown";

export interface SystemCheckDto {
  id: string;
  group: string;
  label: string;
  status: CheckStatus;
  summary: string;
  detail?: string | null;
}

export interface SystemSeriesPointDto {
  at: string;
  cpu_percent?: number | null;
  iowait_percent?: number | null;
  memory_available_percent?: number | null;
  disk_free_bytes?: number | null;
  database_bytes?: number | null;
  log_lines?: number | null;
}

export interface HostProcessDto {
  pid: number;
  name: string;
  cpu_percent: number;
  rss_bytes: number;
  container?: string | null;
}

export interface HostContainerDto {
  id?: string;
  name: string;
  service?: string | null;
  state?: string | null;
  running?: boolean;
  restart_count?: number;
  started_at?: string | null;
  exit_code?: number | null;
  oom_killed?: boolean;
}

export interface HostSnapshotDto {
  collected_at?: string;
  host?: { hostname?: string; uptime_seconds?: number; kernel?: string };
  cpu?: { count?: number; busy_percent?: number; iowait_percent?: number; load_1?: number; load_5?: number; load_15?: number };
  top_processes?: HostProcessDto[];
  memory?: { total_bytes?: number; available_bytes?: number };
  disk?: { total_bytes?: number; used_bytes?: number; free_bytes?: number };
  services?: Record<string, string>;
  containers?: HostContainerDto[] | null;
  logs?: { lines?: number; error_lines?: number; last_error?: string | null };
  tls?: { domain: string; expires_at: string }[];
  storage?: {
    research_db_bytes?: number | null;
    research_db_wal_bytes?: number | null;
    raw_bytes?: number;
    normalized_bytes?: number;
    derived_bytes?: number;
    backups_bytes?: number;
  };
  docker_disk?: Record<string, { size?: string; reclaimable?: string }> | null;
}

export interface SystemHealthDto {
  status: CheckStatus;
  generated_at: string;
  counts: Record<CheckStatus, number>;
  checks: SystemCheckDto[];
  host?: HostSnapshotDto | null;
  host_snapshot_age_seconds?: number | null;
  series: SystemSeriesPointDto[];
  disk_forecast: {
    window_hours?: number;
    bytes_per_day?: number | null;
    database_bytes_per_day?: number | null;
    days_until_full?: number | null;
  };
  pipeline: {
    runner?: {
      status?: string;
      heartbeat_age_seconds?: number | null;
      cycle_seconds_median?: number | null;
      interval_seconds?: number | null;
      cycles_completed?: number;
      cycles_failed?: number;
    };
    ingest?: Record<string, { at: string; age_seconds: number | null }>;
    providers?: Record<string, { label: string; last_response_age_seconds: number | null }>;
    last_cycle?: { retrieved_at?: string | null; requests_used?: Record<string, number> | null };
  };
  request_budget: {
    windows?: Record<string, { spent: number; limit: number; used_percent: number }>;
    window_seconds?: number | null;
    window_resets_at?: string | null;
    owls_monthly_remaining?: number | null;
    owls_monthly_reserve?: number;
    owls_minute_remaining?: number | null;
    owls_throttled?: boolean;
  };
  api: {
    pid?: number;
    version?: string;
    started_at?: string;
    uptime_seconds?: number;
    reports?: {
      name: string;
      state: string;
      age_seconds: number | null;
      last_build_seconds: number | null;
      error: string | null;
    }[];
  };
}

/** The website's own direct request to the API, bypassing every cache. */
export interface ApiProbe {
  ok: boolean;
  status: number | null;
  latencyMs: number | null;
  error: string | null;
  checkedAt: string;
}

/** Group order on the page: follows the data from the machine to the browser. */
export const GROUP_ORDER = [
  "Trading safety",
  "Server",
  "Storage",
  "Data pipeline",
  "Request budget",
  "API",
  "Website"
] as const;
