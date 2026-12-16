import { FilterSheetFrame } from "@/components/filter-sheet-frame";
import { OptionPills } from "@/components/option-pills";
import { useT } from "@/lib/i18n";
import { rangeKey, ranges, reasonKey, reasons, type AlarmReason, type RangeKey } from "@/lib/smartsafe";

export const DEFAULT_RANGE: RangeKey = "30d";

// The time range and the alarm reason. The reason repeats the chips at the top of the grid,
// so every filter can be changed from the floating bar at the bottom. The server filters, so
// no counts.
export function EvidenceFilterSheet({
  visible,
  range,
  reason,
  onRangeChange,
  onReasonChange,
  onClose,
}: {
  visible: boolean;
  range: RangeKey;
  reason: AlarmReason | "all";
  onRangeChange: (range: RangeKey) => void;
  onReasonChange: (reason: AlarmReason | "all") => void;
  onClose: () => void;
}) {
  const t = useT();

  return (
    <FilterSheetFrame
      visible={visible}
      resultLabel={t("alerts.applyFilters")}
      canReset={range !== DEFAULT_RANGE || reason !== "all"}
      onReset={() => {
        onRangeChange(DEFAULT_RANGE);
        onReasonChange("all");
      }}
      onClose={onClose}
    >
      <OptionPills
        title={t("date.range")}
        options={ranges.map((value) => ({ value, label: t(rangeKey[value]) }))}
        selected={range}
        onSelect={onRangeChange}
      />
      <OptionPills
        title={t("camera.reason")}
        options={[
          { value: "all" as const, label: t("camera.reason.all") },
          ...reasons.map((value) => ({ value, label: t(reasonKey[value]) })),
        ]}
        selected={reason}
        onSelect={onReasonChange}
      />
    </FilterSheetFrame>
  );
}
