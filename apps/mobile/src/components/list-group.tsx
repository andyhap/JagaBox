import type { ReactNode } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { Chevron } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";

export function ListGroup({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();

  return (
    <View style={[styles.group, { backgroundColor: colors.surface }, style]}>
      {children}
    </View>
  );
}

// Android gets a ripple and iOS a row highlight, matching each platform's lists.
export function ListRow({
  leading,
  title,
  subtitle,
  value,
  trailing,
  first = false,
  showChevron = true,
  destructive = false,
  accessibilityLabel,
  onPress,
}: {
  leading: ReactNode;
  title: string;
  subtitle?: string;
  value?: string;
  // A control at the end of the row, such as a switch. It replaces the chevron.
  trailing?: ReactNode;
  first?: boolean;
  showChevron?: boolean;
  destructive?: boolean;
  accessibilityLabel?: string;
  onPress?: () => void;
}) {
  const colors = useColors();

  const body = (
    <>
      {leading}
      <View
        style={[
          styles.body,
          !first && {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.softStrong,
          },
        ]}
      >
        <View style={styles.text}>
          {/* Only truncate rows that open somewhere the full text can be read. */}
          <Text
            numberOfLines={onPress ? 1 : undefined}
            style={[
              styles.title,
              { color: destructive ? colors.danger : colors.text },
            ]}
          >
            {title}
          </Text>
          {subtitle && (
            <Text
              numberOfLines={onPress ? 1 : undefined}
              style={[styles.subtitle, { color: colors.textSecondary }]}
            >
              {subtitle}
            </Text>
          )}
        </View>
        {value && (
          <Text style={[styles.value, { color: colors.textSecondary }]}>
            {value}
          </Text>
        )}
        {trailing}
        {showChevron && !trailing && <Chevron />}
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View accessible style={styles.row}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: colors.softStrong }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && Platform.OS === "ios" && { backgroundColor: colors.soft },
      ]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    overflow: "hidden",
    borderRadius: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingLeft: 14,
  },
  body: {
    flex: 1,
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingRight: 10,
  },
  text: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: "500",
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
  },
  value: {
    fontSize: 14,
  },
});
