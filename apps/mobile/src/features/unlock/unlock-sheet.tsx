import { useEffect, useEffectEvent, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { IconTile } from "@/components/icon";
import { useColors } from "@/lib/colors";
import {
  sendUnlockNotification,
  type UnlockNotificationResult,
} from "@/lib/unlock-notification";

import { BottomSheet } from "@/components/bottom-sheet";
import { CodeDisplay } from "./code-display";
import {
  UnlockFailure,
  unlockService,
  type UnlockStatus,
} from "./unlock-service";

type Step = "confirm" | "waiting" | "done" | "failed";

const POLL_MS = 2000;

const failureMessages: Record<string, string> = {
  expired: "The code expired before it was entered on the safe.",
  locked_out: "Too many wrong codes were entered on the safe.",
  rate_limited: "Too many requests. Wait a moment and try again.",
  device_offline: "SmartSafe is offline, so it cannot be unlocked right now.",
  unavailable: "Something went wrong. Please try again.",
};

const titles: Record<Step, string> = {
  confirm: "Unlock safe",
  waiting: "Your code",
  done: unlockService.isDemo ? "Demo unlock complete" : "Unlock confirmed",
  failed: "Unlock stopped",
};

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
  const [step, setStep] = useState<Step>("confirm");
  const [starting, setStarting] = useState(false);
  const [code, setCode] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [notified, setNotified] = useState<UnlockNotificationResult | null>(
    null,
  );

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
        failureMessages[
          failure instanceof UnlockFailure ? failure.code : "unavailable"
        ],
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
    setError(failureMessages[status] ?? failureMessages.unavailable);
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
        Demo mode · no safe is connected, so nothing will be unlocked.
      </Text>
    </View>
  );

  return (
    <BottomSheet visible={visible} title={titles[step]} onClose={close}>
      {step === "confirm" && (
        <View style={styles.body}>
          <IconTile name="lock" tone="brand" size={64} />
          <Text style={[styles.heading, { color: colors.text }]}>
            Unlock SmartSafe 01 from this phone?
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            We will show you a 6-digit code. Enter it on the safe&apos;s keypad
            to unlock it.
          </Text>
          {demoNote}
          {error && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.error, { color: colors.critical }]}
            >
              {error}
            </Text>
          )}
          <View style={styles.actions}>
            <Button label="Show code" loading={starting} onPress={start} />
          </View>
        </View>
      )}

      {step === "waiting" && (
        <View style={styles.body}>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            Enter this code on the safe&apos;s keypad.
          </Text>
          <View style={styles.codeWrap}>
            <CodeDisplay code={code} />
          </View>
          <Text style={[styles.countdown, { color: colors.brandDeep }]}>
            Expires in {formatRemaining(remaining)}
          </Text>
          <View accessibilityLiveRegion="polite" style={styles.waiting}>
            <ActivityIndicator color={colors.brandDeep} />
            <Text style={[styles.text, { color: colors.textSecondary }]}>
              Waiting for the safe…
            </Text>
          </View>
          {demoNote}
          <View style={styles.actions}>
            {unlockService.simulateEntryOnSafe && (
              <Button
                label="Simulate entering the code on the safe"
                onPress={() => unlockService.simulateEntryOnSafe?.()}
              />
            )}
            <Button variant="secondary" label="Cancel" onPress={close} />
          </View>
        </View>
      )}

      {step === "done" && (
        <View accessibilityLiveRegion="polite" style={styles.body}>
          <IconTile name="check" tone="success" size={72} />
          <Text style={[styles.heading, { color: colors.text }]}>
            {unlockService.isDemo ? "Unlock simulated" : "Safe unlocked"}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {unlockService.isDemo
              ? "Demo only. No device was unlocked."
              : "The safe accepted the code."}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {notified === null
              ? "Sending a notification to this phone…"
              : notified === "sent"
                ? "A notification was sent to this phone."
                : "Notifications are off for this app. Turn them on in your phone settings to get a confirmation."}
          </Text>
          <View style={styles.actions}>
            <Button label="Done" onPress={onClose} />
          </View>
        </View>
      )}

      {step === "failed" && (
        <View style={styles.body}>
          <IconTile name="warning" tone="warning" size={64} />
          <Text style={[styles.heading, { color: colors.text }]}>{error}</Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            The old code no longer works. Get a new code to try again.
          </Text>
          <View style={styles.actions}>
            <Button
              label="Start over"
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
