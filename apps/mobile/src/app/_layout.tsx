import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useEffect } from "react";
import { Platform, useColorScheme } from "react-native";

import { TabBar } from "@/components/tab-bar";
import { useColors } from "@/lib/colors";
import { requestNotificationPermission } from "@/lib/test-notification";

export default function RootLayout() {
  const base = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
  const colors = useColors();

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

  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }
    // A failure here is not fatal: the test button asks again and reports it.
    requestNotificationPermission().catch(() => {});
  }, []);

  return (
    <ThemeProvider value={theme}>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Dashboard" }} />
        <Tabs.Screen name="monitoring" options={{ title: "Monitoring" }} />
        <Tabs.Screen name="alerts-events" options={{ title: "Alerts" }} />
        <Tabs.Screen name="camera-evidence" options={{ title: "Camera" }} />
        <Tabs.Screen name="settings" options={{ title: "Settings" }} />
      </Tabs>
    </ThemeProvider>
  );
}
