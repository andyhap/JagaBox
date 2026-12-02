import { FilterSheetFrame } from "@/components/filter-sheet-frame";
import { OptionPills } from "@/components/option-pills";
import { useT } from "@/lib/i18n";
import { rangeKey, ranges, type RangeKey } from "@/lib/smartsafe";

// The time range; the trigger is on the chips. The server filters, so no counts (JB-022).
export function EvidenceFilterSheet({
  visible,
  range,
  onChange,
  onClose,
}: {
  visible: boolean;
  range: RangeKey;
  onChange: (range: RangeKey) => void;
  onClose: () => void;
}) {
  const t = useT();

  return (
    <FilterSheetFrame
      visible={visible}
      resultLabel={t("alerts.applyFilters")}
      canReset={range !== "30d"}
      onReset={() => onChange("30d")}
      onClose={onClose}
    >
      <OptionPills
        title={t("date.range")}
        options={ranges.map((value) => ({ value, label: t(rangeKey[value]) }))}
        selected={range}
        onSelect={onChange}
      />
    </FilterSheetFrame>
  );
}
