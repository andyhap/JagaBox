import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { AccountFailure, accountService } from "../account-service";
import { errorMessage } from "../error-message";
import {
  MIN_PASSWORD_LENGTH,
  validateChangePassword,
  type ChangePasswordErrors,
} from "../forms";

// The fields and request shared by Settings > Change password and the first sign-in
// with a temporary password. Mount it fresh each time so no password stays in memory.
export function ChangePasswordForm({
  currentLabel,
  tint,
  onSubmittingChange,
  onChanged,
}: {
  currentLabel: string;
  // Label and hint color, for a backdrop where the default is too faint.
  tint?: string;
  onSubmittingChange?: (submitting: boolean) => void;
  onChanged: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<ChangePasswordErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function clear(field: keyof ChangePasswordErrors) {
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function setBusy(busy: boolean) {
    setSubmitting(busy);
    onSubmittingChange?.(busy);
  }

  async function submit() {
    if (submitting) return;
    const found = validateChangePassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await accountService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setBusy(false);
      onChanged();
    } catch (failure) {
      if (failure instanceof AccountFailure && failure.fields.currentPassword) {
        setErrors({ currentPassword: failure.fields.currentPassword });
      } else if (failure instanceof AccountFailure && failure.fields.newPassword) {
        setErrors({ newPassword: failure.fields.newPassword });
      } else if (
        failure instanceof AccountFailure &&
        failure.fields.confirmPassword
      ) {
        setErrors({ confirmPassword: failure.fields.confirmPassword });
      } else {
        setError(errorMessage(failure));
      }
      setBusy(false);
    }
  }

  return (
    <View style={styles.body}>
      <TextField
        label={currentLabel}
        tint={tint}
        value={currentPassword}
        onChangeText={(value) => {
          setCurrentPassword(value);
          clear("currentPassword");
        }}
        error={errors.currentPassword}
        secure
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
      />
      <TextField
        label={t("changePassword.new")}
        tint={tint}
        value={newPassword}
        onChangeText={(value) => {
          setNewPassword(value);
          clear("newPassword");
        }}
        error={errors.newPassword}
        hint={t("changePassword.hint", { n: MIN_PASSWORD_LENGTH })}
        secure
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
      />
      <TextField
        label={t("changePassword.confirm")}
        tint={tint}
        value={confirmPassword}
        onChangeText={(value) => {
          setConfirmPassword(value);
          clear("confirmPassword");
        }}
        error={errors.confirmPassword}
        secure
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      {error && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.error, { color: colors.critical }]}
        >
          {error}
        </Text>
      )}
      <Button
        label={t("changePassword.save")}
        loading={submitting}
        onPress={() => void submit()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 14,
  },
  error: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
});
