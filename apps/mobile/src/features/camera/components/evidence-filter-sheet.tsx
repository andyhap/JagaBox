import { FilterSheetFrame } from "@/components/filter-sheet-frame";
import { OptionPills } from "@/components/option-pills";
import { dateRanges, isWithinRange } from "@/lib/dates";
import { useT } from "@/lib/i18n";

import { triggers, type DemoEvidence } from "../demo-data";
import {
  defaultEvidenceFilters,
  filterEvidence,
  sheetFilterCount,
  type EvidenceFilters,
} from "../evidence-filters";

export function EvidenceFilterSheet({
  visible,
  items,
  now,
  filters,
  onChange,
  onClose,
}: {
  visible: boolean;
  items: DemoEvidence[];
  now: number;
  filters: EvidenceFilters;
  onChange: (patch: Partial<EvidenceFilters>) => void;
  onClose: () => void;
}) {
  const t = useT();
  // What each option would leave, with every other filter kept as it is.
  const byRange = filterEvidence(items, filters, now, t.text, "range");
  const byTrigger = filterEvidence(items, filters, now, t.text, "trigger");
  const results = filterEvidence(items, filters, now, t.text).length;

  return (
    <FilterSheetFrame
      visible={visible}
      resultLabel={
        results ? t("camera.showResults", { n: results }) : t("common.noResults")
      }
      canReset={sheetFilterCount(filters) > 0}
      onReset={() =>
        onChange({
          range: defaultEvidenceFilters.range,
          trigger: defaultEvidenceFilters.trigger,
        })
      }
      onClose={onClose}
    >
      <OptionPills
        title={t("date.range")}
        options={dateRanges.map((range) => ({
          value: range.id,
          label: t(`date.range.${range.id}`),
          count: byRange.filter((item) => isWithinRange(item.capturedAt, range.id, now))
            .length,
        }))}
        selected={filters.range}
        onSelect={(range) => onChange({ range })}
      />
      <OptionPills
        title={t("camera.trigger")}
        options={[
          { value: "all" as const, label: t("camera.trigger.all"), count: byTrigger.length },
          ...triggers.map((trigger) => ({
            value: trigger,
            label: t(`camera.trigger.${trigger}`),
            count: byTrigger.filter((item) => item.trigger === trigger).length,
          })),
        ]}
        selected={filters.trigger}
        onSelect={(trigger) => onChange({ trigger })}
      />
    </FilterSheetFrame>
  );
}
