import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

export type ActiveFilter = { key: string; label: string; onRemove: () => void };

// The sheet's filters that are in use, shown on the page so they are never hidden
// behind the Filter chip. One tap on a token removes that filter.
export function ActiveFilters({ filters }: { filters: ActiveFilter[] }) {
  const colors = useColors();
  const t = useT();

  if (filters.length === 0) return null;

  return (
    <View style={styles.row}>
      {filters.map((filter) => (
        <Pressable
          key={filter.key}
          accessibilityRole="button"
          accessibilityLabel={t("common.removeFilter", { label: filter.label })}
          hitSlop={{ top: 6, bottom: 6 }}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            filter.onRemove();
          }}
          style={({ pressed }) => [
            styles.token,
            { backgroundColor: colors.softStrong, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Text style={[styles.label, { color: colors.brandDeep }]}>{filter.label}</Text>
          <Icon name="close" color={colors.brandDeep} size={11} weight="bold" />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  token: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
});
