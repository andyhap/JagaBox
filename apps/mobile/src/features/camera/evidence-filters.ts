import { isWithinRange, type DateRangeId } from "@/lib/dates";

import type { DemoEvidence, EvidenceTrigger, UploadStatus } from "./demo-data";

export type EvidenceFilters = {
  query: string;
  range: DateRangeId;
  trigger: EvidenceTrigger | "all";
  status: UploadStatus | "all";
};

export const defaultEvidenceFilters: EvidenceFilters = {
  query: "",
  range: "last-30d",
  trigger: "all",
  status: "all",
};

// The filters kept in the sheet, as opposed to the search field and status chips.
export function sheetFilterCount(filters: EvidenceFilters) {
  return (["range", "trigger"] as const).filter(
    (key) => filters[key] !== defaultEvidenceFilters[key],
  ).length;
}

export function isDefaultEvidenceFilters(filters: EvidenceFilters) {
  return (Object.keys(defaultEvidenceFilters) as (keyof EvidenceFilters)[]).every(
    (key) => filters[key] === defaultEvidenceFilters[key],
  );
}

/**
 * The items that pass every filter except `skip`, newest first. Skipping one filter
 * gives the counts beside its options: what each pick would leave with the others
 * kept. `text` turns a message key into the words on screen, so the search matches
 * what the user reads; the ID is matched as it is.
 */
export function filterEvidence(
  items: DemoEvidence[],
  filters: EvidenceFilters,
  now: number,
  text: (value: string) => string,
  skip?: keyof EvidenceFilters,
) {
  const query = filters.query.trim().toLowerCase();

  return items
    .filter((item) => {
      if (skip !== "range" && !isWithinRange(item.capturedAt, filters.range, now)) return false;
      if (skip !== "trigger" && filters.trigger !== "all" && item.trigger !== filters.trigger) {
        return false;
      }
      if (skip !== "status" && filters.status !== "all" && item.status !== filters.status) {
        return false;
      }
      if (skip === "query" || !query) return true;
      return [
        item.id,
        text(item.title),
        text(item.summary),
        item.relatedEvent ? text(item.relatedEvent.label) : "",
      ].some((value) => value.toLowerCase().includes(query));
    })
    .sort((a, b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt));
}
