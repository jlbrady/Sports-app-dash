"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export const RESEARCH_REFRESH_MS = 30_000;

/**
 * Keep research pages live without a reload.
 *
 * `router.refresh()` re-renders the server components (which issue read-only API requests)
 * while preserving client state: filters, expanded rows and scroll position. Polling pauses
 * while the tab is hidden and catches up immediately when it becomes visible again. It never
 * starts a research cycle or asks a provider for ingestion.
 */
export function ResearchAutoRefresh({ enabled }: { enabled: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let last = Date.now();
    const refresh = () => {
      last = Date.now();
      router.refresh();
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    }, RESEARCH_REFRESH_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() - last >= RESEARCH_REFRESH_MS) {
        refresh();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, router]);

  return null;
}
