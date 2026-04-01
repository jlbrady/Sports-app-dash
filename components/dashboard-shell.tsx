"use client";

import { startTransition, useEffect, useEffectEvent, useState } from "react";

import { TeamCard } from "@/components/team-card";
import type { DashboardPayload } from "@/lib/sports/types";

const updatedAtFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit"
});

export function DashboardShell({ initialData }: { initialData: DashboardPayload }) {
  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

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

  const staleTeams = data.teams.filter((team) => team.sourceStatus === "stale").length;
  const liveTeams = data.teams.filter((team) => team.state === "live").length;
  const upcomingTeams = data.teams.filter((team) => team.state === "upcoming").length;

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.045] shadow-[var(--shadow-panel)] backdrop-blur-xl">
        <div className="relative px-5 py-6 sm:px-7 sm:py-7">
          <div className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(circle_at_top,rgba(243,201,105,0.18),transparent_60%)]" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-[0.72rem] font-medium uppercase tracking-[0.38em] text-white/55">
                Multi-source sports board
              </p>
              <h1 className="mt-3 font-[family-name:var(--font-heading)] text-4xl tracking-tight text-white sm:text-5xl">
                New York and Michigan, one live board.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-white/70 sm:text-base">
                Official league feeds lead where available, school and team pages fill in watch
                information, and ESPN only steps in when a first-party source leaves a gap.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 self-start lg:items-end">
              <button
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-wait disabled:opacity-70"
                disabled={isRefreshing}
                onClick={() => {
                  void refreshData(true);
                }}
                type="button"
              >
                {isRefreshing ? "Refreshing..." : "Refresh now"}
              </button>
              <p className="text-sm text-white/60">
                Last updated {updatedAtFormatter.format(new Date(data.generatedAt))} ET
              </p>
            </div>
          </div>

          <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
            <SummaryTile label="Live games" value={liveTeams} />
            <SummaryTile label="Upcoming" value={upcomingTeams} />
            <SummaryTile
              emphasis={staleTeams > 0}
              label="Delayed feeds"
              value={staleTeams}
            />
          </div>

          {refreshError ? (
            <div className="relative mt-4 rounded-2xl border border-rose-300/25 bg-rose-300/10 px-4 py-3 text-sm text-rose-50">
              Refresh issue: {refreshError}
            </div>
          ) : null}
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {data.teams.map((team) => (
          <TeamCard key={team.teamKey} team={team} />
        ))}
      </section>
    </main>
  );
}

function SummaryTile({
  label,
  value,
  emphasis = false
}: {
  label: string;
  value: number;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`rounded-[1.5rem] border px-4 py-4 ${
        emphasis
          ? "border-amber-300/30 bg-amber-200/10 text-amber-50"
          : "border-white/10 bg-black/15 text-white"
      }`}
    >
      <p className="text-[0.72rem] uppercase tracking-[0.28em] opacity-70">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}
