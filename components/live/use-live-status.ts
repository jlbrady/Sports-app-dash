"use client";

import { useCallback, useEffect, useState } from "react";

import type { LiveStatusDto, LiveStatusResponse } from "@/lib/live/types";

/** Poll interval while the tab is visible; the executor reports every ~5 s. */
export const LIVE_POLL_MS = 15_000;
/** Broadcast so the header switch and the Live page show the same state instantly. */
const EVENT = "ssd:live-status";

export function publishLiveStatus(status: LiveStatusDto) {
  window.dispatchEvent(new CustomEvent<LiveStatusDto>(EVENT, { detail: status }));
}

export interface LiveStatusState {
  status: LiveStatusDto | null;
  error: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

export function useLiveStatus(pollMs = LIVE_POLL_MS): LiveStatusState {
  const [status, setStatus] = useState<LiveStatusDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/live/status", { cache: "no-store" });
      const body = (await response.json()) as LiveStatusResponse;
      if (body.ok) {
        setStatus(body.status);
        setError(null);
      } else {
        setError(body.error);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "status unavailable");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onPublish = (event: Event) => {
      const detail = (event as CustomEvent<LiveStatusDto>).detail;
      if (detail) {
        setStatus(detail);
        setError(null);
      }
    };
    load();
    const timer = window.setInterval(load, pollMs);
    document.addEventListener("visibilitychange", load);
    window.addEventListener(EVENT, onPublish);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener(EVENT, onPublish);
    };
  }, [pollMs, refresh]);

  return { status, error, loading, refresh };
}

/** POST to the website's switch route; resolves with the new status or throws its message. */
export async function requestMode(
  mode: "live" | "paper",
  extra: { password?: string; confirm?: boolean; note?: string } = {}
): Promise<LiveStatusDto> {
  const response = await fetch("/api/live/control", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode, ...extra })
  });
  let body: LiveStatusResponse;
  try {
    body = (await response.json()) as LiveStatusResponse;
  } catch {
    throw new Error(`Switch failed (${response.status})`);
  }
  if (!body.ok) throw new Error(body.error);
  publishLiveStatus(body.status);
  return body.status;
}

/** Switch one book: ON needs the site password and a confirm (checked by the server route). */
export async function requestBook(
  book: string,
  on: boolean,
  extra: { password?: string; confirm?: boolean } = {}
): Promise<LiveStatusDto> {
  const response = await fetch("/api/live/control", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ book, on, ...extra })
  });
  let body: LiveStatusResponse;
  try {
    body = (await response.json()) as LiveStatusResponse;
  } catch {
    throw new Error(`Switch failed (${response.status})`);
  }
  if (!body.ok) throw new Error(body.error);
  publishLiveStatus(body.status);
  return body.status;
}
