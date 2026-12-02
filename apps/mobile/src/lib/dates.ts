import type { Translate } from "@/lib/i18n";

const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;
// WIB has no daylight saving, so a fixed offset gives the same wall clock as Asia/Jakarta
// without relying on the phone's Intl time-zone data.
const WIB_OFFSET = 7 * HOUR;

export type DateRangeId = "last-24h" | "last-7d" | "last-30d" | "all";

// Labels are the `date.range.<id>` messages.
export const dateRanges: { id: DateRangeId; durationMs?: number }[] = [
  { id: "last-24h", durationMs: DAY },
  { id: "last-7d", durationMs: 7 * DAY },
  { id: "last-30d", durationMs: 30 * DAY },
  { id: "all" },
];

// True when the ISO time falls inside the range ending at `now`. Later times are out.
export function isWithinRange(iso: string, range: DateRangeId, now: number) {
  const time = Date.parse(iso);
  const duration = dateRanges.find((item) => item.id === range)?.durationMs;
  const since = duration === undefined ? -Infinity : now - duration;
  return time >= since && time <= now;
}

/**
 * Moves sample records forward by whole days so the newest falls within the day before
 * `now`. The samples keep the dates of their design reference, which would otherwise age
 * out of the date ranges. Clock times and the gaps between records stay.
 */
export function moveSamplesToRecentDays<K extends string, T extends Record<K, string>>(
  items: readonly T[],
  key: K,
  now: number,
): T[] {
  if (items.length === 0) return [];
  const newest = Math.max(...items.map((item) => Date.parse(item[key])));
  const shift = Math.floor((now - newest) / DAY) * DAY;
  return items.map((item) => ({
    ...item,
    [key]: new Date(Date.parse(item[key]) + shift).toISOString(),
  }));
}

// The day number on the WIB calendar, so "today" matches the times shown.
export function wibDay(time: number) {
  return Math.floor((time + WIB_OFFSET) / DAY);
}

export type WibParts = {
  year: number;
  // 0-based, like Date.
  month: number;
  day: number;
  // 0 is Sunday, like Date.
  weekday: number;
  time: string;
  timeWithSeconds: string;
};

export function wibParts(iso: string | number): WibParts {
  const date = new Date((typeof iso === "number" ? iso : Date.parse(iso)) + WIB_OFFSET);
  const pad = (value: number) => String(value).padStart(2, "0");
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth(),
    day: date.getUTCDate(),
    weekday: date.getUTCDay(),
    time,
    timeWithSeconds: `${time}:${pad(date.getUTCSeconds())}`,
  };
}

export function shortMonth(t: Translate, month: number) {
  return t("date.monthsShort").split(",")[month];
}

export function shortWeekday(t: Translate, weekday: number) {
  return t("date.weekdaysShort").split(",")[weekday];
}

// "15 Oct 2026 · 08:42:12 WIB"
export function formatWibDateTime(t: Translate, iso: string) {
  const parts = wibParts(iso);
  return t("date.full", {
    day: parts.day,
    month: shortMonth(t, parts.month),
    year: parts.year,
    time: parts.timeWithSeconds,
  });
}
