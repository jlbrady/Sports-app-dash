import { load } from "cheerio";

export function cleanLine(value: string) {
  return value.replace(/\s+/g, " ").replace(/\u00a0/g, " ").trim();
}

export function htmlToLines(html: string) {
  const $ = load(html);

  return $.root()
    .text()
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);
}

export function normalizeName(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[#.,'’()]/g, "")
    .replace(/\b(st|state)\b/g, "state")
    .replace(/\bsaint\b/g, "st")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripRecordNoise(value: string | null) {
  if (!value) {
    return null;
  }

  return cleanLine(
    value
      .replace(/\(ex\)/gi, "")
      .replace(/^#\d+\s+/, "")
      .replace(/\s+\(\d+-\d+\)\s*$/, "")
  );
}

export function uniqueBroadcasts<T extends { name: string }>(items: T[]) {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = normalizeName(item.name);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

export function uniqueStrings(items: (string | null | undefined)[]) {
  return Array.from(new Set(items.filter(Boolean) as string[]));
}
