import { wibDay } from "@/lib/dates";
import { eventTime, type DeviceEventItem, type EventSeverity, type EventSource, type RangeKey } from "@/lib/smartsafe";

// The Alerts & Events filters. The server applies them (api-contracts.md, section 3);
// the search box takes a reference ID only.

export type EventFilters = {
  search: string;
  range: RangeKey;
  code: string;
  severity: EventSeverity | "all";
  source: EventSource | "all";
};

export const defaultFilters: EventFilters = {
  search: "",
  range: "30d",
  code: "all",
  severity: "all",
  source: "all",
};

// The filters in the sheet, as opposed to the search field. Severity is there too, though
// its chips also sit at the top of the list.
export function sheetFilterCount(filters: EventFilters) {
  return (["range", "severity", "code", "source"] as const).filter(
    (key) => filters[key] !== defaultFilters[key],
  ).length;
}

export function isDefaultFilters(filters: EventFilters) {
  return (Object.keys(defaultFilters) as (keyof EventFilters)[]).every(
    (key) => filters[key] === defaultFilters[key],
  );
}

export type DayGroup = {
  // Whole days before today: 0 is today, 1 is yesterday.
  daysAgo: number;
  // Any time in that day, for writing out its date.
  time: number;
  events: DeviceEventItem[];
};

// Expects events newest first, as the API returns them.
export function groupByDay(events: DeviceEventItem[], now: number): DayGroup[] {
  const today = wibDay(now);
  const groups: DayGroup[] = [];
  for (const event of events) {
    const time = Date.parse(eventTime(event));
    const daysAgo = today - wibDay(time);
    const last = groups.at(-1);
    if (last && last.daysAgo === daysAgo) last.events.push(event);
    else groups.push({ daysAgo, time, events: [event] });
  }
  return groups;
}
