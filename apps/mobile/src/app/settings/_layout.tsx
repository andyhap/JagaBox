import { Stack } from "expo-router";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// Settings is its own stack inside the Settings tab: the category list first, then
// one page per category with a native header and back button.
export default function SettingsLayout() {
  const colors = useColors();
  const t = useT();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.brandDeep,
        headerTitleStyle: { color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      {/* The list draws its own large title. The title here is still what the back button
          on the pages after it says, instead of the route name. */}
      <Stack.Screen name="index" options={{ headerShown: false, title: t("settings.title") }} />
      <Stack.Screen name="profile" options={{ title: t("settings.profile") }} />
      <Stack.Screen name="accounts" options={{ title: t("settings.accounts") }} />
      <Stack.Screen name="security" options={{ title: t("settings.security") }} />
      <Stack.Screen
        name="notifications"
        options={{ title: t("settings.notifications") }}
      />
      <Stack.Screen name="device" options={{ title: t("settings.device") }} />
      <Stack.Screen name="language" options={{ title: t("language.title") }} />
      <Stack.Screen name="text-size" options={{ title: t("settings.textSize") }} />
    </Stack>
  );
}
