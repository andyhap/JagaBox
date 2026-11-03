import * as Clipboard from "expo-clipboard";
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
  type Account,
} from "../account-service";
import { errorMessage } from "../error-message";
import { validateAddAccount, type AddAccountErrors } from "../forms";

type Created = { account: Account; temporaryPassword: string };

// Mount with a fresh `key` each time it opens: closing it discards the
// temporary password, which is shown only once.
export function AddAccountSheet({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const colors = useColors();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<AddAccountErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  async function submit() {
    const found = validateAddAccount({ fullName, email });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await accountService.createAccount({
        name: fullName,
        email,
      });
      setCreated(result);
      onCreated();
    } catch (failure) {
      if (failure instanceof AccountFailure && failure.fields.email) {
        setErrors({ email: failure.fields.email });
      } else if (failure instanceof AccountFailure && failure.fields.name) {
        setErrors({ fullName: failure.fields.name });
      } else {
        setError(errorMessage(failure));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function copyPassword() {
    if (!created) {
      return;
    }
    try {
      await Clipboard.setStringAsync(created.temporaryPassword);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <BottomSheet
      visible={visible}
      title={created ? "Account created" : "Add account"}
      onClose={onClose}
      dismissible={!submitting}
    >
      {created ? (
        <View accessibilityLiveRegion="polite" style={styles.body}>
          <View style={styles.center}>
            <IconTile name="check" tone="success" size={64} />
            <Text style={[styles.heading, { color: colors.text }]}>
              {created.account.name}
            </Text>
            <Text style={[styles.text, { color: colors.textSecondary }]}>
              {created.account.email}
            </Text>
          </View>

          <View style={[styles.password, { backgroundColor: colors.surface }]}>
            <Text style={[styles.passwordLabel, { color: colors.textSecondary }]}>
              Temporary password
            </Text>
            <Text
              selectable
              style={[styles.passwordValue, { color: colors.text }]}
            >
              {created.temporaryPassword}
            </Text>
          </View>

          <Button
            variant="secondary"
            label={copy === "copied" ? "Copied" : "Copy password"}
            onPress={copyPassword}
          />
          {copy === "failed" && (
            <Text style={[styles.text, { color: colors.critical }]}>
              Could not copy. Press and hold the password to copy it.
            </Text>
          )}

          <Text style={[styles.text, { color: colors.textSecondary }]}>
            This is the only time the password is shown. Give it to the member
            in person. It expires in 24 hours, and they must change it the
            first time they sign in.
          </Text>
          <Button label="Done" onPress={onClose} />
        </View>
      ) : (
        <View style={styles.body}>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            Creates a member account with read-only access. We will generate a
            temporary password for you to hand over.
          </Text>
          <TextField
            label="Full name"
            value={fullName}
            onChangeText={(value) => {
              setFullName(value);
              setErrors((current) => ({ ...current, fullName: undefined }));
            }}
            error={errors.fullName}
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
          />
          <TextField
            label="Email address"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setErrors((current) => ({ ...current, email: undefined }));
            }}
            error={errors.email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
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
          <Button label="Create account" loading={submitting} onPress={submit} />
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 14,
  },
  center: {
    alignItems: "center",
    gap: 6,
  },
  heading: {
    marginTop: 6,
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  password: {
    alignItems: "center",
    gap: 6,
    padding: 16,
    borderRadius: 16,
  },
  passwordLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  passwordValue: {
    fontSize: 22,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    letterSpacing: 1,
    textAlign: "center",
  },
});
