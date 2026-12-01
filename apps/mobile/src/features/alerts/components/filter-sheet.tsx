import { FilterSheetFrame } from "@/components/filter-sheet-frame";
import { OptionPills } from "@/components/option-pills";
import { dateRanges, isWithinRange } from "@/lib/dates";
import { useT } from "@/lib/i18n";

import { eventTypes, type DemoLogEvent } from "../demo-data";
import {
  defaultFilters,
  filterEvents,
  sheetFilterCount,
  type EventFilters,
} from "../event-filters";

export function FilterSheet({
  visible,
  events,
  now,
  filters,
  sources,
  onChange,
  onClose,
}: {
  visible: boolean;
  events: DemoLogEvent[];
  now: number;
  filters: EventFilters;
  // Source values as stored on the events: message keys or product names.
  sources: string[];
  onChange: (patch: Partial<EventFilters>) => void;
  onClose: () => void;
}) {
  const t = useT();
  // What each option would leave, with every other filter kept as it is.
  const byRange = filterEvents(events, filters, now, t.text, "range");
  const byType = filterEvents(events, filters, now, t.text, "type");
  const bySource = filterEvents(events, filters, now, t.text, "source");
  const results = filterEvents(events, filters, now, t.text).length;

  return (
    <FilterSheetFrame
      visible={visible}
      resultLabel={
        results ? t("alerts.showResults", { n: results }) : t("common.noResults")
      }
      canReset={sheetFilterCount(filters) > 0}
      onReset={() =>
        onChange({
          range: defaultFilters.range,
          type: defaultFilters.type,
          source: defaultFilters.source,
        })
      }
      onClose={onClose}
    >
      <OptionPills
        title={t("date.range")}
        options={dateRanges.map((range) => ({
          value: range.id,
          label: t(`date.range.${range.id}`),
          count: byRange.filter((event) => isWithinRange(event.occurredAt, range.id, now))
            .length,
        }))}
        selected={filters.range}
        onSelect={(range) => onChange({ range })}
      />
      <OptionPills
        title={t("alerts.type")}
        options={[
          { value: "all" as const, label: t("alerts.type.all"), count: byType.length },
          ...eventTypes.map((type) => ({
            value: type,
            label: t(`alerts.type.${type}`),
            count: byType.filter((event) => event.type === type).length,
          })),
        ]}
        selected={filters.type}
        onSelect={(type) => onChange({ type })}
      />
      <OptionPills
        title={t("alerts.source")}
        options={[
          { value: "all", label: t("alerts.source.all"), count: bySource.length },
          ...sources.map((source) => ({
            value: source,
            label: t.text(source),
            count: bySource.filter((event) => event.source === source).length,
          })),
        ]}
        selected={filters.source}
        onSelect={(source) => onChange({ source })}
      />
    </FilterSheetFrame>
  );
}
