"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";

import { DEFAULT_ZONE, ZONE_COOKIE, validZone } from "@/lib/time-zone";

const Zone = createContext(DEFAULT_ZONE);
const PLAIN_UTC = /^(Etc\/)?(UTC|UCT|GMT|GMT[+-]0|Greenwich|Universal|Zulu)$/i;

/**
 * Supplies the viewer's time zone to client components. The server renders with the zone from
 * the cookie; if the browser's own zone differs (first visit, or travelling), this saves it
 * and re-renders once, so every time on the page is in the viewer's zone.
 */
export function TimeZoneProvider({ zone, children }: { zone: string; children: ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    const browser = validZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    // Plain UTC/GMT is what Firefox's fingerprinting protection reports, not where anyone
    // is: keep US Eastern rather than show UTC (owner: "my timezone not UTC").
    if (!browser || PLAIN_UTC.test(browser) || browser === zone) return;
    // A display preference only: not a session, and readable by the page on purpose.
    document.cookie = `${ZONE_COOKIE}=${encodeURIComponent(browser)}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    router.refresh();
  }, [zone, router]);
  return <Zone.Provider value={zone}>{children}</Zone.Provider>;
}

export function useTimeZone() {
  return useContext(Zone);
}
