import { shortMonth, shortWeekday, wibParts } from "@/lib/dates";
import type { MessageKey, Translate } from "@/lib/i18n";

import type { EventSeverity } from "./demo-data";
import type { DayGroup } from "./event-filters";

export const severityKey: Record<EventSeverity, MessageKey> = {
  critical: "tone.critical",
  warning: "tone.warning",
  info: "tone.info",
  success: "tone.success",
};

// "Today", "Yesterday", then the weekday and date, all on the WIB calendar.
export function dayLabel(t: Translate, group: DayGroup) {
  if (group.daysAgo === 0) return t("alerts.today");
  if (group.daysAgo === 1) return t("alerts.yesterday");
  const parts = wibParts(group.time);
  return t("alerts.dayLabel", {
    weekday: shortWeekday(t, parts.weekday),
    day: parts.day,
    month: shortMonth(t, parts.month),
  });
}
