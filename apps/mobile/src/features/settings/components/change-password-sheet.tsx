import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { IconTile } from "@/components/icon";
import { TextField } from "@/components/text-field";
import { useColors } from "@/lib/colors";

import {
  AccountFailure,
  accountService,
  DEMO_CURRENT_PASSWORD,
} from "../account-service";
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
      await accountService.changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setDone(true);
    } catch (failure) {
      if (failure instanceof AccountFailure && failure.fields.currentPassword) {
        setErrors({ currentPassword: failure.fields.currentPassword });
      } else if (failure instanceof AccountFailure && failure.fields.newPassword) {
        setErrors({ newPassword: failure.fields.newPassword });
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
      title="Change password"
      onClose={onClose}
      dismissible={!submitting}
    >
      {done ? (
        <View accessibilityLiveRegion="polite" style={styles.done}>
          <IconTile name="check" tone="success" size={64} />
          <Text style={[styles.heading, { color: colors.text }]}>
            Password changed
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            Your other devices were signed out. This one stays signed in.
          </Text>
          <View style={styles.full}>
            <Button label="Done" onPress={onClose} />
          </View>
        </View>
      ) : (
        <View style={styles.body}>
          {accountService.isDemo && (
            <View style={[styles.demo, { backgroundColor: colors.infoSoft }]}>
              <Text style={[styles.demoText, { color: colors.text }]}>
                Demo mode · nothing is saved. The current password is{" "}
                {DEMO_CURRENT_PASSWORD}.
              </Text>
            </View>
          )}
          <TextField
            label="Current password"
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
            label="New password"
            value={newPassword}
            onChangeText={(value) => {
              setNewPassword(value);
              clear("newPassword");
            }}
            error={errors.newPassword}
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
            secure
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
          />
          <TextField
            label="Confirm new password"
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
          <Button label="Save password" loading={submitting} onPress={submit} />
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
  demo: {
    padding: 12,
    borderRadius: 12,
  },
  demoText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
});
