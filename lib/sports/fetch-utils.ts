const DEFAULT_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
  accept: "application/json, text/plain, */*"
};

export async function fetchJson<T>(url: string, timeoutMs = 5_000) {
  return fetchWithTimeout(url, timeoutMs, { headers: DEFAULT_HEADERS }, (response) =>
    response.json() as Promise<T>
  );
}

export async function fetchText(url: string, timeoutMs = 5_000) {
  return fetchWithTimeout(url, timeoutMs, { headers: DEFAULT_HEADERS }, (response) => response.text());
}

/**
 * The timeout covers the whole exchange, body included (bug hunt M7): a source that sends
 * headers and then stalls used to hold the board build for undici's ~300 s body timeout.
 */
async function fetchWithTimeout<R>(
  url: string,
  timeoutMs: number,
  init: RequestInit,
  read: (response: Response) => Promise<R>
): Promise<R> {
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      reject(new Error(`Request timed out after ${timeoutMs} ms`));
    }, timeoutMs);
  });

  const exchange = (async () => {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`);
    }

    return read(response);
  })();

  try {
    return await Promise.race([exchange, deadline]);
  } finally {
    clearTimeout(timer);
    if (!timedOut) controller.abort();
    exchange.catch(() => undefined); // a late failure after the race is not unhandled
  }
}

export function formatDateForApi(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function formatCompactDate(date: Date) {
  return formatDateForApi(date).replaceAll("-", "");
}

export function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function nowInEastern() {
  return new Date(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    })
      .format(new Date())
      .replace(",", "")
      .replaceAll("/", "-")
  );
}

export function toIsoFromLocalText(value: string, fallbackTimeZone = "ET") {
  const cleaned = value.replace(/\s+/g, " ").trim();
  const zone = /(?:ET|CT|MT|PT)$/.exec(cleaned)?.[0] ?? fallbackTimeZone;
  const normalized = cleaned.replace(/\s+(ET|CT|MT|PT)$/, "");

  if (!LOCAL_DATE_TIME_PATTERN.test(normalized)) {
    return null;
  }

  // Read the wall-clock fields back with an explicit UTC offset so they come out exactly
  // as written, independent of the time zone the server happens to run in.
  const wallClock = new Date(`${normalized} GMT+0000`);

  if (Number.isNaN(wallClock.getTime())) {
    return null;
  }

  const wallClockMs = Date.UTC(
    wallClock.getUTCFullYear(),
    wallClock.getUTCMonth(),
    wallClock.getUTCDate(),
    wallClock.getUTCHours(),
    wallClock.getUTCMinutes(),
    wallClock.getUTCSeconds(),
    wallClock.getUTCMilliseconds()
  );

  const parsed = new Date(wallClockToUtcMs(wallClockMs, resolveTimeZone(zone)));

  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/**
 * `<Month> <day>, <year> <h>:<mm>[ <AM|PM>]` — the shapes the schedule parsers build.
 * Anything else is rejected up front, because `new Date` happily turns junk into a year
 * 400 timestamp instead of reporting a parse failure.
 */
const LOCAL_DATE_TIME_PATTERN =
  /^[A-Za-z]{3,9}\.?\s+\d{1,2},\s*\d{4}\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]\.?M\.?)?$/i;

const TIME_ZONE_BY_ABBREVIATION: Record<string, string> = {
  ET: "America/New_York",
  CT: "America/Chicago",
  MT: "America/Denver",
  PT: "America/Los_Angeles"
};

const DEFAULT_TIME_ZONE_ABBREVIATION = "ET";

function resolveTimeZone(zone: string) {
  return (
    TIME_ZONE_BY_ABBREVIATION[zone] ?? TIME_ZONE_BY_ABBREVIATION[DEFAULT_TIME_ZONE_ABBREVIATION]
  );
}

function wallClockToUtcMs(wallClockMs: number, timeZone: string) {
  // First guess: treat the wall clock as if it were UTC. The guess is then re-checked
  // against the offset actually in force at the candidate instant, which matters on DST
  // transition days — there the offset at the guessed instant is not the offset that
  // applies to the requested wall clock, and a single pass lands an hour off.
  let instantMs = wallClockMs - getTimeZoneOffsetMs(timeZone, new Date(wallClockMs));

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const correctedMs = wallClockMs - getTimeZoneOffsetMs(timeZone, new Date(instantMs));

    if (correctedMs === instantMs) {
      break;
    }

    instantMs = correctedMs;
  }

  return instantMs;
}

/**
 * Milliseconds to add to a UTC instant to get the wall clock in `timeZone`, resolved for
 * the specific date — so `America/New_York` is -5h in January (EST) and -4h in July (EDT).
 * Hardcoding one offset per abbreviation is what made winter schedules an hour early.
 */
function getTimeZoneOffsetMs(timeZone: string, date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);

  const read = (type: "year" | "month" | "day" | "hour" | "minute" | "second") =>
    Number(parts.find((part) => part.type === type)?.value);

  const epochMs = date.getTime() - date.getUTCMilliseconds();

  return Date.UTC(read("year"), read("month") - 1, read("day"), read("hour"), read("minute"), read("second")) - epochMs;
}
