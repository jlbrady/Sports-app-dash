import { researchAuthHeaders } from "@/lib/research/client";
import { researchBaseUrl } from "@/lib/research/service";
import type { LiveStatusDto } from "@/lib/live/types";

/**
 * Server-only link to the backend's real-money endpoints. Never imported by client code:
 * `LIVE_CONTROL_TOKEN` (the website's half of the arm-switch secret) and the API base URL stay
 * on the server. Never cached: this is a control surface, a stale answer is a wrong answer.
 */

const TIMEOUT_MS = 10_000;

export class LiveBackendError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown
  ) {
    super(message);
    this.name = "LiveBackendError";
  }
}

export function liveControlToken(): string {
  return process.env.LIVE_CONTROL_TOKEN?.trim() ?? "";
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const base = researchBaseUrl().replace(/\/$/, "");
  try {
    const response = await fetch(`${base}${path}`, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
      headers: { accept: "application/json", ...researchAuthHeaders(), ...(init.headers ?? {}) }
    });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (!response.ok) {
      const detail =
        body && typeof body === "object" && "detail" in body && typeof body.detail === "string"
          ? body.detail
          : `${path} responded ${response.status}`;
      throw new LiveBackendError(detail, response.status, body);
    }
    return body as T;
  } catch (error) {
    if (error instanceof LiveBackendError) throw error;
    const reason = error instanceof Error ? error.message : "request failed";
    throw new LiveBackendError(`${path} failed: ${reason}`, 502);
  } finally {
    clearTimeout(timeout);
  }
}

export function getLiveStatus(): Promise<LiveStatusDto> {
  return call<LiveStatusDto>("/api/v1/live/status");
}

export const LIVE_BOOKS = ["kalshi", "novig", "prophetx"] as const;
export type LiveBook = (typeof LIVE_BOOKS)[number];

/** One book's real-money switch. ON is only sent after the site password (route). */
export function setLiveBook(book: LiveBook, on: boolean, note?: string): Promise<LiveStatusDto> {
  const token = liveControlToken();
  if (!token) {
    return Promise.reject(
      new LiveBackendError("LIVE_CONTROL_TOKEN is not set on the website (Vercel)", 503)
    );
  }
  return call<LiveStatusDto>("/api/v1/live/control", {
    method: "POST",
    headers: { "content-type": "application/json", "x-live-control-token": token },
    body: JSON.stringify({ book, on, actor: "website", note })
  });
}

export function setLiveArmed(armed: boolean, note?: string): Promise<LiveStatusDto> {
  const token = liveControlToken();
  if (!token) {
    return Promise.reject(
      new LiveBackendError("LIVE_CONTROL_TOKEN is not set on the website (Vercel)", 503)
    );
  }
  return call<LiveStatusDto>("/api/v1/live/control", {
    method: "POST",
    headers: { "content-type": "application/json", "x-live-control-token": token },
    body: JSON.stringify({ armed, actor: "website", note })
  });
}
