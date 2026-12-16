import type { ReactNode } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useTabBarInset, useTabBarScroll } from "@/lib/tab-bar-inset";

// Shared frame of the Settings sub-pages. The native stack header above it already
// carries the title and the back button, so only the content scrolls here.
export function SettingsPage({
  children,
  refreshing,
  onRefresh,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const colors = useColors();
  const tabBarInset = useTabBarInset();
  const onTabScroll = useTabBarScroll();

  return (
    <ScrollView
      style={{ backgroundColor: colors.canvas }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.scroll, { paddingBottom: tabBarInset + 24 }]}
      showsVerticalScrollIndicator={false}
      onScroll={onTabScroll}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing ?? false} onRefresh={onRefresh} />
        ) : undefined
      }
    >
      <View style={styles.inner}>{children}</View>
    </ScrollView>
  );
}

export function PageLoading({ label }: { label: string }) {
  const colors = useColors();
  return (
    <View accessibilityLabel={label} style={styles.state}>
      <ActivityIndicator color={colors.brandDeep} />
    </View>
  );
}

export function PageError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const colors = useColors();
  const t = useT();
  return (
    <View accessibilityLiveRegion="polite" style={styles.state}>
      <Text style={[styles.stateText, { color: colors.critical }]}>
        {message}
      </Text>
      <Button variant="secondary" label={t("common.tryAgain")} onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    paddingTop: 8,
  },
  inner: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 720,
    gap: 22,
    paddingHorizontal: 16,
  },
  state: {
    alignItems: "stretch",
    gap: 12,
    paddingVertical: 24,
  },
  stateText: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
});
