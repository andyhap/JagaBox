import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; accessibilityLabel: string; onPress: () => void };
  children: ReactNode;
}) {
  const colors = useColors();

  return (
    <View>
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          {title}
        </Text>
        {action && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action.accessibilityLabel}
            hitSlop={8}
            onPress={action.onPress}
            style={({ pressed }) => [
              styles.action,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.actionLabel, { color: colors.brandDeep }]}>
              {action.label}
            </Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 32,
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
  },
  action: {
    justifyContent: "center",
    minHeight: 32,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
});
