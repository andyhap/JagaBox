import { FilterSheetFrame } from "@/components/filter-sheet-frame";
import { OptionPills } from "@/components/option-pills";
import { useT } from "@/lib/i18n";
import { eventCodes, eventSources, eventTitle, rangeKey, ranges, sourceKey } from "@/lib/smartsafe";

import { defaultFilters, sheetFilterCount, type EventFilters } from "../event-filters";

// Range, event type, and source. The server filters, so the options carry no counts (JB-022).
export function FilterSheet({
  visible,
  filters,
  onChange,
  onClose,
}: {
  visible: boolean;
  filters: EventFilters;
  onChange: (patch: Partial<EventFilters>) => void;
  onClose: () => void;
}) {
  const t = useT();

  return (
    <FilterSheetFrame
      visible={visible}
      resultLabel={t("alerts.applyFilters")}
      canReset={sheetFilterCount(filters) > 0}
      onReset={() =>
        onChange({ range: defaultFilters.range, code: defaultFilters.code, source: defaultFilters.source })
      }
      onClose={onClose}
    >
      <OptionPills
        title={t("date.range")}
        options={ranges.map((range) => ({ value: range, label: t(rangeKey[range]) }))}
        selected={filters.range}
        onSelect={(range) => onChange({ range })}
      />
      <OptionPills
        title={t("alerts.type")}
        options={[
          { value: "all", label: t("alerts.type.all") },
          ...eventCodes.map((code) => ({ value: code as string, label: eventTitle(code, t) })),
        ]}
        selected={filters.code}
        onSelect={(code) => onChange({ code })}
      />
      <OptionPills
        title={t("alerts.source")}
        options={[
          { value: "all" as const, label: t("alerts.source.all") },
          ...eventSources.map((source) => ({ value: source, label: t(sourceKey[source]) })),
        ]}
        selected={filters.source}
        onSelect={(source) => onChange({ source })}
      />
    </FilterSheetFrame>
  );
}
