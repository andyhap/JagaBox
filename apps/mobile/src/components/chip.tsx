import { Pressable, StyleSheet } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";

// A filter chip. Filled when active; the optional count says how many items it leaves.
export function Chip({
  label,
  count,
  icon,
  active,
  disabled = false,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  count?: number;
  icon?: IconName;
  active: boolean;
  // For a pick that would leave nothing; it stays visible, dimmed.
  disabled?: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const foreground = active ? colors.onBrand : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? colors.brandFill : colors.surface,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {icon ? <Icon name={icon} color={foreground} size={15} weight="semibold" /> : null}
      <Text style={[styles.label, { color: foreground }]}>{label}</Text>
      {count !== undefined ? (
        <Text
          style={[
            styles.count,
            { color: active ? colors.onBrand : colors.textSecondary },
          ]}
        >
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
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
