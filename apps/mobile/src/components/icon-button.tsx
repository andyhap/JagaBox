import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { useColors } from "@/lib/colors";

// A square button that shows only an icon, so the label is required for screen readers.
export function IconButton({
  icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  loading = false,
  disabled = false,
}: {
  icon: IconName;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const colors = useColors();
  const inactive = loading || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ busy: loading, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      android_ripple={{ color: colors.softStrong, borderless: false }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.soft,
          opacity: disabled ? 0.4 : pressed || loading ? 0.7 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.brandDeep} />
      ) : (
        <Icon name={icon} color={colors.brandDeep} size={26} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    width: 52,
    height: 52,
    borderRadius: 14,
    borderCurve: "continuous",
    overflow: "hidden",
  },
});
