"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

export const RESEARCH_REFRESH_MS = 30_000;

export interface ResearchRefresh {
  /** True while a refresh's server render is in flight. */
  pending: boolean;
  /** When the next automatic refresh is due (epoch ms). */
  nextAt: number;
  /** Refresh now and restart the 30 s countdown. */
  refresh: () => void;
}

/**
 * Keep a research page live without a reload.
 *
 * `router.refresh()` re-renders the server components (which issue read-only API requests)
 * while preserving client state: filters, expanded rows and scroll position. Wrapping it in a
 * transition exposes `pending`, which drives the status pill's spinner. Polling pauses while
 * the tab is hidden and catches up immediately when it becomes visible again. It never starts
 * a research cycle or asks a provider for ingestion.
 */
export function useResearchRefresh(): ResearchRefresh {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [nextAt, setNextAt] = useState(() => Date.now() + RESEARCH_REFRESH_MS);
  const last = useRef(Date.now());

  const refresh = useCallback(() => {
    last.current = Date.now();
    setNextAt(last.current + RESEARCH_REFRESH_MS);
    startTransition(() => router.refresh());
  }, [router]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - last.current >= RESEARCH_REFRESH_MS) {
        refresh();
      }
    }, 1_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() - last.current >= RESEARCH_REFRESH_MS) {
        refresh();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  return { pending, nextAt, refresh };
}
