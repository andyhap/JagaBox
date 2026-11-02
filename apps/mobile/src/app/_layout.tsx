import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useEffect } from "react";
import { Platform, useColorScheme } from "react-native";

import { requestNotificationPermission } from "@/lib/test-notification";

export default function RootLayout() {
  const theme = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;

  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }
    // A failure here is not fatal: the test button asks again and reports it.
    requestNotificationPermission().catch(() => {});
  }, []);

  return (
    <ThemeProvider value={theme}>
      <NativeTabs backgroundColor={theme.colors.card}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Dashboard</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="square.grid.2x2.fill" md="dashboard" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="monitoring">
          <NativeTabs.Trigger.Label>Monitoring</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="waveform.path.ecg" md="monitoring" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="alerts-events">
          <NativeTabs.Trigger.Label>Alerts</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="bell.fill" md="notifications" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="camera-evidence">
          <NativeTabs.Trigger.Label>Camera</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="camera.fill" md="photo_camera" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="gearshape.fill" md="settings" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </ThemeProvider>
  );
}
