const DEFAULT_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
  accept: "application/json, text/plain, */*"
};

export async function fetchJson<T>(url: string, timeoutMs = 5_000) {
  const response = await fetchWithTimeout(url, timeoutMs, {
    headers: DEFAULT_HEADERS
  });

  return (await response.json()) as T;
}

export async function fetchText(url: string, timeoutMs = 5_000) {
  const response = await fetchWithTimeout(url, timeoutMs, {
    headers: DEFAULT_HEADERS
  });

  return response.text();
}

async function fetchWithTimeout(url: string, timeoutMs: number, init?: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`);
    }

    return response;
  } finally {
    clearTimeout(timeout);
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

  const parsed = new Date(`${normalized} ${mapTimeZone(zone)}`);

  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function mapTimeZone(zone: string) {
  switch (zone) {
    case "CT":
      return "GMT-0500";
    case "MT":
      return "GMT-0600";
    case "PT":
      return "GMT-0700";
    default:
      return "GMT-0400";
  }
}
