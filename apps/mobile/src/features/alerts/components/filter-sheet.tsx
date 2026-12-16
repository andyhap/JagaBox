import { FilterSheetFrame } from "@/components/filter-sheet-frame";
import { OptionPills } from "@/components/option-pills";
import { useT } from "@/lib/i18n";
import {
  eventCodes,
  eventSources,
  eventTitle,
  rangeKey,
  ranges,
  severities,
  severityKey,
  sourceKey,
} from "@/lib/smartsafe";

import { defaultFilters, sheetFilterCount, type EventFilters } from "../event-filters";

// Range, severity, event type, and source. Severity repeats the chips at the top of the list,
// so every filter can be changed from the floating bar at the bottom. The server filters, so
// the options carry no counts.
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
        onChange({
          range: defaultFilters.range,
          severity: defaultFilters.severity,
          code: defaultFilters.code,
          source: defaultFilters.source,
        })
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
        title={t("alerts.severity")}
        options={[
          { value: "all" as const, label: t("alerts.severity.all") },
          ...severities.map((severity) => ({ value: severity, label: t(severityKey[severity]) })),
        ]}
        selected={filters.severity}
        onSelect={(severity) => onChange({ severity })}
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
