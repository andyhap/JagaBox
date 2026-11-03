import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { useColors } from "@/lib/colors";

export function Button({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "destructive";
}) {
  const colors = useColors();
  const filled = variant !== "secondary";
  const background =
    variant === "destructive"
      ? colors.danger
      : variant === "primary"
        ? colors.brandFill
        : colors.softStrong;
  const foreground = filled ? colors.onBrand : colors.brandDeep;
  const inactive = loading || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          opacity: disabled ? 0.4 : pressed || loading ? 0.7 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <Text style={[styles.label, { color: foreground }]}>{label}</Text>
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
  label: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
});
