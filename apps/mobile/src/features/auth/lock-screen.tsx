import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { IconTile } from "@/components/icon";
import type { BiometricFailure } from "@/lib/biometric";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { discardSavedSession, unlockWithBiometrics } from "@/lib/session";

// Shown when a saved session waits for a fingerprint or face. Nothing has been sent
// to the API yet, and the session is only resumed once the phone confirms the user.
export function LockScreen() {
  const colors = useColors();
  const t = useT();
  const [busy, setBusy] = useState(false);
  // Kept as the reason, not the words, so a language change reads right at once.
  const [failure, setFailure] = useState<BiometricFailure | null>(null);
  const prompted = useRef(false);

  async function unlock() {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    const result = await unlockWithBiometrics();
    // On success the root layout replaces this screen, so only a failure lands here.
    if (result) {
      setFailure(result);
      setBusy(false);
    }
  }

  // Asks right away when the screen opens, once even if React mounts it twice.
  useEffect(() => {
    if (prompted.current) return;
    prompted.current = true;
    void unlock();
  });

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <IconTile name="lock" tone="brand" size={64} />
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.text }]}
      >
        {t("lock.title")}
      </Text>
      <Text style={[styles.body, { color: colors.textSecondary }]}>
        {t("lock.body")}
      </Text>
      {failure ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.body, { color: colors.critical }]}
        >
          {t(`lock.${failure}`)}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button label={t("lock.unlock")} loading={busy} onPress={() => void unlock()} />
        <Button
          variant="secondary"
          label={t("lock.usePassword")}
          disabled={busy}
          onPress={() => void discardSavedSession()}
        />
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
    marginTop: 8,
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  actions: {
    alignSelf: "stretch",
    maxWidth: 320,
    width: "100%",
    gap: 10,
    marginTop: 12,
  },
});
