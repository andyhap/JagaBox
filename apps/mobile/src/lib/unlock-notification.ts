import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { requestNotificationPermission } from "@/lib/test-notification";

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
          title: "SmartSafe · Demo unlock",
          body: "Simulated unlock. No device was unlocked.",
        }
      : {
          title: "SmartSafe unlock confirmed",
          body: "SmartSafe 01 received the unlock command.",
        },
    trigger: channelReady ? { channelId: CHANNEL_ID } : null,
  });
  return "sent";
}
