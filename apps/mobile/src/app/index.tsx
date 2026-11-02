import { useTheme } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { PlaceholderScreen } from "@/components/placeholder-screen";
import { sendTestNotification } from "@/lib/test-notification";

export default function Index() {
  const { colors } = useTheme();
  const [message, setMessage] = useState<string | null>(null);

  async function handlePress() {
    setMessage(null);
    try {
      const result = await sendTestNotification();
      setMessage(
        result === "sent"
          ? "Tes notification terkirim."
          : "Permission notifikasi nonaktif. Izinkan di pengaturan ponsel Anda.",
      );
    } catch (error) {
      console.warn("[test-notification]", error);
      setMessage("Tidak dapat mengirim notifikasi uji.");
    }
  }

  return (
    <PlaceholderScreen title="OKE">
      <Pressable
        accessibilityRole="button"
        onPress={handlePress}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Text style={styles.buttonLabel}>Tes notifikasi</Text>
      </Pressable>
      {message && (
        <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      )}
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
  },
  buttonLabel: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  message: {
    marginTop: 16,
    textAlign: "center",
  },
});
