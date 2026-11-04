import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { requestNotificationPermission } from "@/lib/test-notification";
import { translate } from "./i18n";

const CHANNEL_ID = "safe-access";

export type UnlockNotificationResult = "sent" | "permission-denied";

async function createChannel(): Promise<boolean> {
  if (Platform.OS !== "android") {
    return false;
  }
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Safe access",
      importance: Notifications.AndroidImportance.HIGH,
    });
    return true;
  } catch (error) {
    console.warn("[unlock-notification] channel not created", error);
    return false;
  }
}

// Sent only after the unlock was confirmed. A simulated unlock says so, so the
// notification never claims a physical safe was opened.
export async function sendUnlockNotification(
  simulated: boolean,
): Promise<UnlockNotificationResult> {
  if (Platform.OS === "web") {
    return "permission-denied";
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  if (!(await requestNotificationPermission())) {
    return "permission-denied";
  }
  const channelReady = await createChannel();

  await Notifications.scheduleNotificationAsync({
    content: simulated
      ? {
          title: translate("notification.demoTitle"),
          body: translate("notification.demoBody"),
        }
      : {
          title: translate("notification.title"),
          body: translate("notification.body"),
        },
    trigger: channelReady ? { channelId: CHANNEL_ID } : null,
  });
  return "sent";
}
