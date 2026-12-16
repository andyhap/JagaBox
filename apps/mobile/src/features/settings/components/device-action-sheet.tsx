import * as Clipboard from "expo-clipboard";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { apiRequest, ApiRequestError, errorMessage } from "@/lib/api/client";
import { useColors } from "@/lib/colors";
import { boardName, type DeviceKind } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

export type DeviceAction =
  | { type: "create" | "rotate" | "revoke"; kind: DeviceKind }
  | { type: "pin" };

const PATH = "/settings/device-connection";

// Resolves with the one-time key for Create and Rotate.
async function send(action: DeviceAction, current_password: string, pin: string) {
  if (action.type === "pin") {
    await apiRequest("PUT", `${PATH}/safe-pin`, { pin, confirm_pin: pin, current_password });
    return;
  }
  const suffix = action.type === "create" ? "" : `/${action.type}`;
  const answer = await apiRequest<{ key: { device_key: string } } | undefined>(
    "POST",
    `${PATH}/components/${action.kind}/key${suffix}`,
    { current_password },
  );
  return answer?.key.device_key;
}

// The safe has the buttons B1 to B4.
const pinDigits = (value: string) => value.replace(/[^1-4]/g, "").slice(0, 6);

// Every action here needs the Master password. Mount it only while open: closing it discards
// the password, the PIN, and the key, which is shown once.
export function DeviceActionSheet({
  action,
  onClose,
  onChanged,
}: {
  action: DeviceAction;
  onClose: () => void;
  onChanged: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  // Set at once, unlike state: a second tap in the same frame must not rotate the key twice.
  const sending = useRef(false);
  const [deviceKey, setDeviceKey] = useState<string>();
  const [copy, setCopy] = useState<"copy" | "copied" | "failed">("copy");

  const isPin = action.type === "pin";
  const name = isPin ? "" : boardName(action.kind, t);

  async function submit() {
    if (sending.current) return;
    const found: Record<string, string> = {};
    if (isPin && pin.length !== 6) found.pin = t("device.pinFormat");
    if (isPin && confirmPin !== pin) found.confirm_pin = t("device.pinMismatch");
    if (!password) found.current_password = t("validation.password");
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    sending.current = true;
    setBusy(true);
    try {
      const key = await send(action, password, pin);
      setPassword("");
      if (key) setDeviceKey(key);
      else onClose();
    } catch (error) {
      const fields = error instanceof ApiRequestError ? error.fields : {};
      setErrors(Object.keys(fields).length > 0 ? fields : { notice: errorMessage(error) });
    }
    sending.current = false;
    setBusy(false);
    // After a failure too: the state may differ, or the answer may have been lost on the way.
    onChanged();
  }

  async function copyKey(value: string) {
    try {
      await Clipboard.setStringAsync(value);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  if (deviceKey) {
    return (
      <BottomSheet
        visible
        title={t("device.key.issued", { name })}
        onClose={onClose}
        dismissible={false}
      >
        <View style={styles.body}>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {t("device.key.issuedText")}
          </Text>
          <Text
            selectable
            style={[styles.key, { backgroundColor: colors.surface, color: colors.text }]}
          >
            {deviceKey}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {t("device.key.steps", { name })}
          </Text>
          <Button
            variant="secondary"
            label={t(`device.key.${copy}`)}
            onPress={() => void copyKey(deviceKey)}
          />
          <Button label={t("common.done")} onPress={onClose} />
        </View>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      visible
      title={isPin ? t("device.pinSet") : `${t(`device.key.${action.type}`)} · ${name}`}
      onClose={onClose}
      dismissible={!busy}
    >
      <View style={styles.body}>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {isPin ? t("device.pinText") : t(`device.key.${action.type}Text`, { name })}
          {!isPin && action.type === "revoke" && action.kind === "esp32"
            ? t("device.key.revokeInactive")
            : ""}
        </Text>
        {isPin && (
          <>
            <TextField
              label={t("device.pinNew")}
              value={pin}
              onChangeText={(value) => setPin(pinDigits(value))}
              error={errors.pin}
              hint={t("device.pinHint")}
              secure
              keyboardType="number-pad"
              autoComplete="off"
            />
            <TextField
              label={t("device.pinConfirm")}
              value={confirmPin}
              onChangeText={(value) => setConfirmPin(pinDigits(value))}
              error={errors.confirm_pin}
              secure
              keyboardType="number-pad"
              autoComplete="off"
            />
          </>
        )}
        <TextField
          label={t("device.masterPassword")}
          value={password}
          onChangeText={setPassword}
          error={errors.current_password}
          secure
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
        />
        {errors.notice && (
          <Text accessibilityLiveRegion="polite" style={[styles.text, { color: colors.critical }]}>
            {errors.notice}
          </Text>
        )}
        <Button
          label={isPin ? t("device.pinSave") : t(`device.key.${action.type}`)}
          variant={action.type === "rotate" || action.type === "revoke" ? "destructive" : "primary"}
          loading={busy}
          onPress={() => void submit()}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 14,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
  },
  key: {
    padding: 16,
    borderRadius: 16,
    fontSize: 15,
  },
});
