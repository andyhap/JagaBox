import { useEffect, useEffectEvent, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { IconTile } from "@/components/icon";
import { IconButton } from "@/components/icon-button";
import { TextField } from "@/components/text-field";
import { errorMessage } from "@/lib/api/client";
import { authenticate, biometricKind } from "@/lib/biometric";
import { biometricLockEnabledFor } from "@/lib/biometric-lock";
import { useColors } from "@/lib/colors";
import { translate, useT, type MessageKey } from "@/lib/i18n";
import { reauthenticate, useCurrentUser } from "@/lib/session";
import {
  sendUnlockNotification,
  type UnlockNotificationResult,
} from "@/lib/unlock-notification";

import { BottomSheet } from "@/components/bottom-sheet";
import { CodeDisplay } from "./code-display";
import {
  CODE_LENGTH,
  UnlockFailure,
  unlockService,
  type UnlockStatus,
} from "./unlock-service";

type Step = "confirm" | "waiting" | "done" | "failed";

const POLL_MS = 2000;

const failureKeys: Record<string, MessageKey> = {
  expired: "unlock.failure.expired",
  locked_out: "unlock.failure.locked_out",
  rate_limited: "unlock.failure.rate_limited",
  device_offline: "unlock.failure.device_offline",
  unavailable: "unlock.failure.unavailable",
};

// Why an unlock stopped, in words. An unknown reason reads as a generic failure.
function failureMessage(reason: string): string {
  return translate(failureKeys[reason] ?? failureKeys.unavailable);
}

function formatRemaining(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function Button({
  label,
  onPress,
  loading = false,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  variant?: "primary" | "secondary";
}) {
  const colors = useColors();
  const primary = variant === "primary";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: loading }}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: primary ? colors.brandFill : colors.softStrong,
          opacity: pressed || loading ? 0.7 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? colors.onBrand : colors.brandDeep} />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            { color: primary ? colors.onBrand : colors.brandDeep },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// Mount with a fresh `key` each time it opens so the flow starts from the top.
export function UnlockSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const email = useCurrentUser()?.email;
  const titles: Record<Step, string> = {
    confirm: t("unlock.title.confirm"),
    waiting: t("unlock.title.waiting"),
    done: unlockService.isDemo ? t("unlock.title.doneDemo") : t("unlock.title.done"),
    failed: t("unlock.title.failed"),
  };
  const [step, setStep] = useState<Step>("confirm");
  const [starting, setStarting] = useState(false);
  const [code, setCode] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [notified, setNotified] = useState<UnlockNotificationResult | null>(
    null,
  );
  const [password, setPassword] = useState("");
  // Set when this account turned the biometric lock on, which also shows the code.
  const [biometric, setBiometric] = useState<"face" | "fingerprint" | null>(
    null,
  );

  useEffect(() => {
    if (!email) return;
    let active = true;
    Promise.all([biometricLockEnabledFor(email), biometricKind()]).then(
      ([enabled, kind]) => {
        if (active) setBiometric(enabled ? kind : null);
      },
    );
    return () => {
      active = false;
    };
  }, [email]);

  // The code is only shown once the user proves it is them, by password or biometrics.
  async function confirmWithPassword() {
    if (starting) return;
    if (!password) {
      setError(t("validation.passwordForCode"));
      return;
    }
    setStarting(true);
    setError(null);
    try {
      await reauthenticate(password);
      setPassword("");
    } catch (failure) {
      setError(errorMessage(failure));
      setStarting(false);
      return;
    }
    await start();
  }

  async function confirmWithBiometrics() {
    if (starting) return;
    setError(null);
    const result = await authenticate(t("bio.confirmUnlockCode"));
    if (!result.ok) {
      if (result.reason !== "cancelled") {
        setError(t("unlock.verifyFailed"));
      }
      return;
    }
    await start();
  }

  async function start() {
    setStarting(true);
    setError(null);
    try {
      const session = await unlockService.start();
      setCode(session.code);
      setExpiresAt(Date.now() + session.expiresInSeconds * 1000);
      setNow(Date.now());
      setStep("waiting");
    } catch (failure) {
      setError(
        failureMessage(failure instanceof UnlockFailure ? failure.code : "unavailable"),
      );
    } finally {
      setStarting(false);
    }
  }

  // Reads the latest state, so the timers below never act on a stale step.
  const handleStatus = useEffectEvent(async (status: UnlockStatus) => {
    if (step !== "waiting" || status === "waiting") {
      return;
    }
    if (status === "confirmed") {
      setStep("done");
      const sent = await sendUnlockNotification(unlockService.isDemo).catch(
        (): UnlockNotificationResult => "permission-denied",
      );
      setNotified(sent);
      return;
    }
    setError(failureMessage(status));
    setStep("failed");
  });

  useEffect(() => {
    if (step !== "waiting") {
      return;
    }
    const clock = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= expiresAt) {
        handleStatus("expired");
      }
    }, 1000);
    const poll = setInterval(async () => {
      try {
        handleStatus(await unlockService.status());
      } catch {
        // Keep waiting: the next poll may succeed.
      }
    }, POLL_MS);
    return () => {
      clearInterval(clock);
      clearInterval(poll);
    };
  }, [step, expiresAt]);

  async function close() {
    if (step === "waiting") {
      await unlockService.cancel().catch(() => {});
    }
    onClose();
  }

  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));

  const demoNote = unlockService.isDemo && (
    <View style={[styles.demo, { backgroundColor: colors.infoSoft }]}>
      <Text style={[styles.demoText, { color: colors.text }]}>
        {t("unlock.demoNote")}
      </Text>
    </View>
  );

  return (
    <BottomSheet visible={visible} title={titles[step]} onClose={close}>
      {step === "confirm" && (
        <View style={styles.body}>
          <IconTile name="lock" tone="brand" size={64} />
          <Text style={[styles.heading, { color: colors.text }]}>
            {t("unlock.heading")}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {t("unlock.confirmBody", { n: CODE_LENGTH })}
          </Text>
          {demoNote}
          <View style={styles.field}>
            <TextField
              label={t("unlock.accountPassword")}
              icon="lock"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setError(null);
              }}
              secure
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={() => void confirmWithPassword()}
            />
          </View>
          {error && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.error, { color: colors.critical }]}
            >
              {error}
            </Text>
          )}
          <View style={styles.confirmRow}>
            <View style={styles.confirmButton}>
              <Button
                label={t("unlock.showCode")}
                loading={starting}
                onPress={() => void confirmWithPassword()}
              />
            </View>
            {biometric ? (
              <IconButton
                icon={biometric === "face" ? "faceId" : "fingerprint"}
                accessibilityLabel={
                  biometric === "face"
                    ? t("unlock.showCodeFace")
                    : t("unlock.showCodeFingerprint")
                }
                disabled={starting}
                onPress={() => void confirmWithBiometrics()}
              />
            ) : null}
          </View>
        </View>
      )}

      {step === "waiting" && (
        <View style={styles.body}>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {t("unlock.enterCode")}
          </Text>
          <View style={styles.codeWrap}>
            <CodeDisplay code={code} />
          </View>
          <Text style={[styles.countdown, { color: colors.brandDeep }]}>
            {t("unlock.expiresIn", { time: formatRemaining(remaining) })}
          </Text>
          <View accessibilityLiveRegion="polite" style={styles.waiting}>
            <ActivityIndicator color={colors.brandDeep} />
            <Text style={[styles.text, { color: colors.textSecondary }]}>
              {t("unlock.waiting")}
            </Text>
          </View>
          {demoNote}
          <View style={styles.actions}>
            {unlockService.simulateEntryOnSafe && (
              <Button
                label={t("unlock.simulate")}
                onPress={() => unlockService.simulateEntryOnSafe?.()}
              />
            )}
            <Button variant="secondary" label={t("common.cancel")} onPress={close} />
          </View>
        </View>
      )}

      {step === "done" && (
        <View accessibilityLiveRegion="polite" style={styles.body}>
          <IconTile name="check" tone="success" size={72} />
          <Text style={[styles.heading, { color: colors.text }]}>
            {unlockService.isDemo ? t("unlock.simulated") : t("unlock.unlocked")}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {unlockService.isDemo
              ? t("unlock.demoOnly")
              : t("unlock.accepted")}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {notified === null
              ? t("unlock.notifying")
              : notified === "sent"
                ? t("unlock.notified")
                : t("unlock.notificationsOff")}
          </Text>
          <View style={styles.actions}>
            <Button label={t("common.done")} onPress={onClose} />
          </View>
        </View>
      )}

      {step === "failed" && (
        <View style={styles.body}>
          <IconTile name="warning" tone="warning" size={64} />
          <Text style={[styles.heading, { color: colors.text }]}>{error}</Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {t("unlock.oldCode")}
          </Text>
          <View style={styles.actions}>
            <Button
              label={t("unlock.startOver")}
              onPress={() => {
                setError(null);
                setStep("confirm");
              }}
            />
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    alignItems: "center",
    gap: 12,
    paddingTop: 8,
  },
  heading: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  error: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  demo: {
    alignSelf: "stretch",
    padding: 12,
    borderRadius: 12,
  },
  demoText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  codeWrap: {
    alignSelf: "stretch",
    marginTop: 4,
  },
  countdown: {
    fontSize: 15,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  waiting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  field: {
    alignSelf: "stretch",
  },
  confirmRow: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 8,
  },
  confirmButton: {
    flex: 1,
  },
  actions: {
    alignSelf: "stretch",
    gap: 10,
    marginTop: 8,
  },
  button: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
});
