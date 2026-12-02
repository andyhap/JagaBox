import type { Translate } from "@/lib/i18n";

const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;
// WIB has no daylight saving, so a fixed offset gives the same wall clock as Asia/Jakarta
// without relying on the phone's Intl time-zone data.
const WIB_OFFSET = 7 * HOUR;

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
