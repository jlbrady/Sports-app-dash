import { DEFAULT_ZONE, ZONE_COOKIE, validZone } from "@/lib/time-zone";

/** A cookie value as a zone; anything malformed or unknown is US Eastern (never an error). */
function zoneFrom(raw: string | undefined): string {
  if (!raw) return DEFAULT_ZONE;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return DEFAULT_ZONE;
  }
  return validZone(decoded) ?? DEFAULT_ZONE;
}

/** The viewer's zone for server rendering: the browser-set cookie, else US Eastern. */
export async function getViewerZone(): Promise<string> {
  const { cookies } = await import("next/headers");
  return zoneFrom((await cookies()).get(ZONE_COOKIE)?.value);
}

/** The same, for route handlers given the raw request. */
export function zoneOfRequest(request: Request): string {
  return zoneFrom(
    request.headers
      .get("cookie")
      ?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${ZONE_COOKIE}=`))
      ?.slice(ZONE_COOKIE.length + 1)
  );
}
