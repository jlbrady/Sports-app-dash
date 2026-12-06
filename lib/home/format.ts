/** Small, dependency-free formatters for the home page (client-safe). Times are Eastern. */
import { DEFAULT_ZONE } from "@/lib/time-zone";

export function usd(value: number | null | undefined, { signed = false, cents = true } = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0
  });
  const sign = value < 0 ? "−" : signed && value > 0 ? "+" : "";
  return `${sign}$${abs}`;
}

/** A 0–1 price as cents: 0.473 → "47.3¢". */
export function cents(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}¢`;
}

/** A fraction as a percent: 0.071 → "+7.1%". */
export function pct(value: number | null | undefined, { signed = true, digits = 1 } = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value < 0 ? "−" : signed && value > 0 ? "+" : "";
  return `${sign}${Math.abs(value * 100).toFixed(digits)}%`;
}

export function tone(value: number | null | undefined): "pos" | "neg" | "flat" {
  if (value === null || value === undefined || Math.abs(value) < 0.005) return "flat";
  return value > 0 ? "pos" : "neg";
}

function span(ms: number): string {
  const minutes = Math.round(Math.abs(ms) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

/** Just the span: "2h 10m". */
export function until(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "—";
  return span(new Date(iso).getTime() - now);
}

/** Times show in the viewer's zone (components/time-zone.tsx; US Eastern until known). */
export function clock(iso: string | null | undefined, zone: string = DEFAULT_ZONE): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone });
}

/** Calendar date in the zone as a day number, so "tomorrow" is right across daylight-saving changes. */
function etDay(ms: number, zone: string): number {
  const [m, d, y] = new Date(ms).toLocaleDateString("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).split("/");
  return Date.UTC(Number(y), Number(m) - 1, Number(d)) / 86_400_000;
}

/** "Today", "Tomorrow", "Yesterday", else "Tue, Dec 8". */
export function dayLabel(iso: string | null | undefined, now = Date.now(), zone: string = DEFAULT_ZONE): string {
  if (!iso) return "—";
  const diff = etDay(new Date(iso).getTime(), zone) - etDay(now, zone);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: zone });
}

export const VENUE_NAME: Record<string, string> = { kalshi: "Kalshi", novig: "Novig", prophetx: "ProphetX" };

export function venueName(id: string | null | undefined): string {
  return id ? (VENUE_NAME[id] ?? id) : "—";
}

/** "Sacramento Kings at Phoenix Suns" → ["Sacramento Kings", "Phoenix Suns"]. */
export function splitEvent(name: string): [string, string] | null {
  const m = name.match(/^(.*?)\s+(?:at|@|vs\.?)\s+(.*)$/i);
  return m ? [m[1].trim(), m[2].trim()] : null;
}

/** Key for matching the same game across feeds that spell it differently. */
export function gameKey(name: string): string {
  const parts = splitEvent(name);
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").trim();
  if (!parts) return norm(name);
  return [norm(parts[0]), norm(parts[1])].sort().join("|");
}

const SPORT_SUFFIX = /\s+(basketball|football|hockey|baseball)$/i;
/** School qualifiers that make a different team: "Michigan" is not "Michigan State". */
const DIFFERENT_SCHOOL = new Set(["state", "st", "tech", "am", "southern", "central", "eastern", "western", "northern"]);

const normTeam = (s: string) =>
  s.replace(SPORT_SUFFIX, "").toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();

/** "Michigan Basketball" → "Michigan" (the board's team names carry the sport). */
export function cleanTeam(name: string): string {
  return name.replace(SPORT_SUFFIX, "").trim();
}

/** Same team across feeds: "Michigan" ~ "Michigan Wolverines", "Rangers" ~ "New York Rangers". */
export function sameTeam(a: string, b: string): boolean {
  const x = normTeam(a);
  const y = normTeam(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  if (long.startsWith(`${short} `)) return !DIFFERENT_SCHOOL.has(long.slice(short.length + 1).split(" ")[0]);
  return long.endsWith(` ${short}`);
}

/** Same game whichever side each feed lists first. */
export function sameMatch(a: [string, string], b: [string, string]): boolean {
  return (sameTeam(a[0], b[0]) && sameTeam(a[1], b[1])) || (sameTeam(a[0], b[1]) && sameTeam(a[1], b[0]));
}
