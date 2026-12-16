import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";

export function Button({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  compact = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "destructive" | "destructiveSoft";
  // For buttons inside a card; still 44 pt tall.
  compact?: boolean;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  const filled = variant === "primary" || variant === "destructive";
  const background =
    variant === "destructive"
      ? colors.danger
      : variant === "primary"
        ? colors.brandFill
        : variant === "destructiveSoft"
          ? colors.criticalSoft
          : colors.softStrong;
  const foreground = filled
    ? colors.onBrand
    : variant === "destructiveSoft"
      ? colors.dangerText
      : colors.brandDeep;
  const inactive = loading || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: loading, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        {
          backgroundColor: background,
          opacity: disabled ? 0.4 : pressed || loading ? 0.7 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <Text style={[styles.label, compact && styles.compactLabel, { color: foreground }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  compact: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  label: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  compactLabel: {
    fontSize: 15,
  },
});
