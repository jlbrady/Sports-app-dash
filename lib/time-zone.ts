/**
 * The viewer's time zone (owner, 2026-12-06: "Display in my timezone"). The browser reports
 * its zone into the `ssd-tz` cookie (components/time-zone.tsx); the server reads it
 * (lib/time-zone-server.ts) so server-rendered times match. Until the first visit has set
 * it, times show in US Eastern. Client-safe; display only (never used for day boundaries in
 * the data, which stay in ET where the feeds need them).
 */
export const DEFAULT_ZONE = "America/New_York";
export const ZONE_COOKIE = "ssd-tz";

/** An IANA zone this runtime knows, else null. */
export function validZone(zone: string | null | undefined): string | null {
  if (!zone || zone.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(zone)) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return null;
  }
}

/** "ET", "PT", "CT", "GMT", "GMT+1", "UTC": short, at that instant (so EST vs EDT never matters). */
export function zoneLabel(zone: string, at: Date = new Date()): string {
  const part = (style: "shortGeneric" | "short") =>
    new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: style }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "";
  const generic = part("shortGeneric");
  return generic && generic.length <= 4 && !generic.startsWith("GMT") ? generic : part("short") || zone;
}

const ISO_IN_TEXT = /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})/g;

/**
 * Text from the backend (health-check summaries) with every ISO timestamp in it rewritten in
 * the viewer's zone: "Window resets 2026-12-07T06:51:48Z" → "Window resets Dec 7, 1:51 AM ET".
 */
export function localizeTimes(text: string, zone?: string): string;
export function localizeTimes(text: string | null | undefined, zone?: string): string | null | undefined;
export function localizeTimes(text: string | null | undefined, zone: string = DEFAULT_ZONE) {
  if (!text) return text;
  return text.replace(ISO_IN_TEXT, (iso) => {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return iso;
    const shown = at.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: zone });
    return `${shown} ${zoneLabel(zone, at)}`;
  });
}
