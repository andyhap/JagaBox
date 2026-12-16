import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// `count` is left out when the server filters and no count is known.
export type PillOption<T extends string> = { value: T; label: string; count?: number };

// A titled set of pills where exactly one is picked. They wrap, so a whole group is
// visible at once. Each pill says how many results it would leave; a pill that would
// leave none is dimmed and cannot be picked, unless it is the current pick.
export function OptionPills<T extends string>({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string;
  options: PillOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <View style={styles.group}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.textSecondary }]}
      >
        {title}
      </Text>
      <View style={styles.pills}>
        {options.map((option) => {
          const active = option.value === selected;
          const empty = option.count === 0 && !active;
          const foreground = active ? colors.onBrand : colors.text;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityLabel={
                option.count === undefined
                  ? option.label
                  : t("common.optionA11y", { label: option.label, n: option.count })
              }
              accessibilityState={{ selected: active, disabled: empty }}
              disabled={empty}
              hitSlop={{ top: 4, bottom: 4 }}
              onPress={() => {
                if (active) return;
                Haptics.selectionAsync().catch(() => {});
                onSelect(option.value);
              }}
              style={({ pressed }) => [
                styles.pill,
                {
                  backgroundColor: active ? colors.brandFill : colors.surface,
                  opacity: empty ? 0.45 : pressed ? 0.7 : 1,
                },
              ]}
            >
              {active ? (
                <Icon name="check" color={foreground} size={13} weight="bold" />
              ) : null}
              <Text style={[styles.label, { color: foreground }]}>{option.label}</Text>
              {option.count !== undefined ? (
                <Text
                  style={[
                    styles.count,
                    { color: active ? colors.onBrand : colors.textSecondary },
                  ]}
                >
                  {option.count}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 10,
  },
  title: {
    marginLeft: 4,
    fontSize: 13,
    fontWeight: "600",
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
  },
  count: {
    fontSize: 13,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
});
