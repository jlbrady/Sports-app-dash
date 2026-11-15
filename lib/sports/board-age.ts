/** A board this old when the page opens is refreshed at once instead of on the next poll. */
export const REFRESH_ON_OPEN_AFTER_MS = 60_000;

export function boardNeedsRefresh(generatedAt: string, now = Date.now()) {
  const generated = Date.parse(generatedAt);
  return !Number.isFinite(generated) || now - generated > REFRESH_ON_OPEN_AFTER_MS;
}
