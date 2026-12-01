import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { useColorScheme } from "react-native";

import { AuthGate } from "@/features/auth/auth-gate";
import { LaunchSplash } from "@/components/launch-splash";
import { TabBar } from "@/components/tab-bar";
import { gateFor } from "@/lib/auth-gate";
import { useColors } from "@/lib/colors";
import { loadLanguage, useT } from "@/lib/i18n";
import { loadSession, useSession } from "@/lib/session";

// The native splash stays up until LaunchSplash has drawn over it and hides it.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const base = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
  const colors = useColors();
  const t = useT();
  const gate = gateFor(useSession());

  // Restores the session from secure storage once, when the app starts.
  useEffect(() => {
    void loadSession();
    // The saved language replaces the phone's own as soon as it is read.
    void loadLanguage();
  }, []);

  // The navigation theme follows the app palette, so nothing flashes a default color.
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.brandDeep,
      background: colors.canvas,
      card: colors.surface,
      text: colors.text,
      border: colors.softStrong,
    },
  };

  // Notification permission is not asked here, at launch, before the user has signed
  // in or knows what it is for. The Test notification button asks when pressed.

  return (
    <ThemeProvider value={theme}>
      {gate === "app" ? (
        <Tabs
          tabBar={(props) => <TabBar {...props} />}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.canvas },
          }}
        >
          <Tabs.Screen name="index" options={{ title: t("tab.dashboard") }} />
          <Tabs.Screen name="monitoring" options={{ title: t("tab.monitoring") }} />
          <Tabs.Screen name="alerts-events" options={{ title: t("tab.alerts") }} />
          <Tabs.Screen name="camera-evidence" options={{ title: t("tab.camera") }} />
          <Tabs.Screen name="settings" options={{ title: t("tab.settings") }} />
        </Tabs>
      ) : (
        <AuthGate gate={gate} />
      )}
      <LaunchSplash ready={gate !== "loading"} />
    </ThemeProvider>
  );
}
