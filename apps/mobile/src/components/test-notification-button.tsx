import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { sendTestNotification } from "@/lib/test-notification";

export function TestNotificationButton() {
  const colors = useColors();
  const t = useT();
  const [message, setMessage] = useState<string | null>(null);

  async function handlePress() {
    setMessage(null);
    try {
      const result = await sendTestNotification();
      setMessage(
        result === "sent"
          ? t("notification.testSent")
          : t("notification.testDenied"),
      );
    } catch (error) {
      console.warn("[test-notification]", error);
      setMessage(t("notification.testError"));
    }
  }

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        onPress={handlePress}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.brandFill, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Text style={[styles.buttonLabel, { color: colors.onBrand }]}>
          {t("notification.testButton")}
        </Text>
      </Pressable>
      {message && (
        <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  message: {
    marginTop: 10,
    fontSize: 13,
    textAlign: "center",
  },
});
