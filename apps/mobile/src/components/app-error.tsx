import type { ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// Shown by the root layout's ErrorBoundary in place of the whole app when a screen throws
// while rendering, so one fault does not close the app. The error itself is not shown: it
// can carry internal details and means nothing to the user.
export function AppError({ retry }: ErrorBoundaryProps) {
  const colors = useColors();
  const t = useT();

  // A fault during start-up would otherwise leave this behind the native splash.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {t("error.crashTitle")}
      </Text>
      <Text style={[styles.body, { color: colors.textSecondary }]}>{t("error.crashBody")}</Text>
      <View style={styles.action}>
        <Button label={t("common.tryAgain")} onPress={() => void retry()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  action: {
    alignSelf: "center",
    maxWidth: 320,
    width: "100%",
    marginTop: 8,
  },
});
