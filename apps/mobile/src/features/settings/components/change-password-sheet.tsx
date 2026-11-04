import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { IconTile } from "@/components/icon";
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

// Mount with a fresh `key` each time it opens so no password stays in memory.
export function ChangePasswordSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<ChangePasswordErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  function clear(field: keyof ChangePasswordErrors) {
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    const found = validateChangePassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    setSubmitting(true);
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
      setDone(true);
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
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <BottomSheet
      visible={visible}
      title={t("security.changePassword")}
      onClose={onClose}
      dismissible={!submitting}
    >
      {done ? (
        <View accessibilityLiveRegion="polite" style={styles.done}>
          <IconTile name="check" tone="success" size={64} />
          <Text style={[styles.heading, { color: colors.text }]}>
            {t("changePassword.done")}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {t("changePassword.doneBody")}
          </Text>
          <View style={styles.full}>
            <Button label={t("common.done")} onPress={onClose} />
          </View>
        </View>
      ) : (
        <View style={styles.body}>
          <TextField
            label={t("changePassword.current")}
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
            onSubmitEditing={submit}
          />
          {error && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.text, { color: colors.critical }]}
            >
              {error}
            </Text>
          )}
          <Button
            label={t("changePassword.save")}
            loading={submitting}
            onPress={submit}
          />
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 14,
  },
  done: {
    alignItems: "center",
    gap: 10,
    paddingTop: 8,
  },
  full: {
    alignSelf: "stretch",
    marginTop: 8,
  },
  heading: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
});
