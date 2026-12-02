import { isWithinRange, wibDay, type DateRangeId } from "@/lib/dates";

import type { DemoLogEvent, EventSeverity, EventType } from "./demo-data";

export type EventFilters = {
  query: string;
  range: DateRangeId;
  type: EventType | "all";
  severity: EventSeverity | "all";
  source: string;
};

export const defaultFilters: EventFilters = {
  query: "",
  range: "last-30d",
  type: "all",
  severity: "all",
  source: "all",
};

// The filters kept in the sheet, as opposed to the search field and severity chips.
export function sheetFilterCount(filters: EventFilters) {
  return (["range", "type", "source"] as const).filter(
    (key) => filters[key] !== defaultFilters[key],
  ).length;
}

export function isDefaultFilters(filters: EventFilters) {
  return (Object.keys(defaultFilters) as (keyof EventFilters)[]).every(
    (key) => filters[key] === defaultFilters[key],
  );
}

/**
 * The events that pass every filter except `skip`, newest first. Skipping one filter
 * gives the counts beside its options: what each pick would leave with the others
 * kept. `text` turns a message key into the words on screen, so the search matches
 * what the user reads.
 */
export function filterEvents(
  events: DemoLogEvent[],
  filters: EventFilters,
  now: number,
  text: (value: string) => string,
  skip?: keyof EventFilters,
) {
  const query = filters.query.trim().toLowerCase();

  return events
    .filter((event) => {
      if (skip !== "range" && !isWithinRange(event.occurredAt, filters.range, now)) return false;
      if (skip !== "type" && filters.type !== "all" && event.type !== filters.type) return false;
      if (skip !== "severity" && filters.severity !== "all" && event.severity !== filters.severity) {
        return false;
      }
      if (skip !== "source" && filters.source !== "all" && event.source !== filters.source) {
        return false;
      }
      if (skip === "query" || !query) return true;
      return [event.title, event.description, event.source].some((value) =>
        text(value).toLowerCase().includes(query),
      );
    })
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}

export type DayGroup = {
  // Whole days before today: 0 is today, 1 is yesterday.
  daysAgo: number;
  // Any time in that day, for writing out its date.
  time: number;
  events: DemoLogEvent[];
};

// Expects events newest first, as `filterEvents` returns them.
export function groupByDay(events: DemoLogEvent[], now: number): DayGroup[] {
  const today = wibDay(now);
  const groups: DayGroup[] = [];
  for (const event of events) {
    const time = Date.parse(event.occurredAt);
    const daysAgo = today - wibDay(time);
    const last = groups.at(-1);
    if (last && last.daysAgo === daysAgo) last.events.push(event);
    else groups.push({ daysAgo, time, events: [event] });
  }
  return groups;
}
