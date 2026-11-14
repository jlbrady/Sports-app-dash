"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Refresh server-rendered stored data without remounting the page.
 *
 * `router.refresh()` preserves client state such as active filters and an expanded opportunity,
 * while causing the server components to issue read-only API requests. It never starts a
 * research cycle or asks a provider for ingestion.
 */
export function ResearchAutoRefresh({ enabled }: { enabled: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const timer = window.setInterval(() => router.refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [enabled, router]);

  return null;
}
