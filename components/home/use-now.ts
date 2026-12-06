"use client";

import { useEffect, useState } from "react";

/**
 * The current time, ticking every `everyMs`. Starts from the server's snapshot time so the
 * first client render matches the server HTML, then moves to the real clock.
 */
export function useNow(initialIso: string, everyMs = 1_000): number {
  const [now, setNow] = useState(() => new Date(initialIso).getTime());
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}
