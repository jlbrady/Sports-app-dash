"use client";

import { useEffect, useState } from "react";

/** The current time, re-read every `intervalMs`, so ages and staleness tick without a refresh. */
export function useNow(intervalMs = 1_000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  return now;
}
