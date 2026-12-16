import * as Haptics from "expo-haptics";
import { ScrollView, StyleSheet } from "react-native";

import { Chip } from "@/components/chip";
import { useT } from "@/lib/i18n";

// One row that scrolls sideways: a chip that opens the sheet with the other filters, when the
// screen has no other way to open it, then "All" and one chip per option. Each option shows how many items it would leave,
// so an empty pick is visible before it is made.
export function FilterChipRow<T extends string>({
  options,
  selected,
  total,
  sheetFilters,
  countLabel,
  onSelect,
  onOpenFilters,
}: {
  // Without counts (server filters) the chips show the label only.
  options: { value: T; label: string; count?: number }[];
  selected: T | "all";
  total?: number;
  // How many of the sheet's filters are not on their default.
  sheetFilters?: number;
  // The chip's accessible name, such as "Critical, 1 event".
  countLabel: (label: string, count: number) => string;
  onSelect: (value: T | "all") => void;
  // Left out when the screen opens the sheet elsewhere, such as from its floating search bar.
  onOpenFilters?: () => void;
}) {
  const t = useT();

  const pick = (value: T | "all") => {
    if (value === selected) return;
    Haptics.selectionAsync().catch(() => {});
    onSelect(value);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {onOpenFilters ? (
        <Chip
          icon="filter"
          label={sheetFilters ? t("common.filterCount", { n: sheetFilters }) : t("common.filter")}
          accessibilityLabel={t("common.filterA11y", { n: sheetFilters ?? 0 })}
          active={Boolean(sheetFilters)}
          onPress={onOpenFilters}
        />
      ) : null}
      <Chip
        label={t("common.all")}
        count={total}
        accessibilityLabel={total === undefined ? t("common.all") : countLabel(t("common.all"), total)}
        active={selected === "all"}
        onPress={() => pick("all")}
      />
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          count={option.count}
          accessibilityLabel={option.count === undefined ? option.label : countLabel(option.label, option.count)}
          active={selected === option.value}
          disabled={option.count === 0 && selected !== option.value}
          onPress={() => pick(option.value)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingHorizontal: 16,
  },
});
