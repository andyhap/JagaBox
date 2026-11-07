import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { translate } from "./i18n";

const ANDROID_CHANNEL_ID = "test-notifications";

export type TestNotificationResult = "sent" | "permission-denied";

let androidChannelReady = false;

async function createAndroidChannel() {
  if (Platform.OS !== "android") {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Test notifications",
      importance: Notifications.AndroidImportance.HIGH,
    });
    androidChannelReady = true;
  } catch (error) {
    // Expo Go on Android rejected this call. Without a channel, Android falls
    // back to the "Miscellaneous" channel that expo-notifications creates.
    console.warn("[test-notification] channel not created", error);
  }
}

// Asked in context only, when the user presses Test notification; never at app launch.
// Future server push notifications should ask after sign-in, with an explanation first.
export async function requestNotificationPermission(): Promise<boolean> {
  // Android 13+ only shows the permission prompt once a channel exists.
  await createAndroidChannel();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  if (existingStatus === "granted") {
    return true;
  }
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

export async function sendTestNotification(): Promise<TestNotificationResult> {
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

  await Notifications.scheduleNotificationAsync({
    content: {
      title: translate("notification.testTitle"),
      body: translate("notification.testBody"),
    },
    trigger: androidChannelReady ? { channelId: ANDROID_CHANNEL_ID } : null,
  });
  return "sent";
}
