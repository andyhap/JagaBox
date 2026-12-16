import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// Mount with a fresh `key` each time it opens so no password stays in memory.
export function BiometricPasswordSheet({
  visible,
  email,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  email: string;
  onClose: () => void;
  // Resolves with a message when it failed, or undefined when it worked.
  onConfirm: (password: string) => Promise<string | undefined>;
}) {
  const colors = useColors();
  const t = useT();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (submitting) return;
    if (!password) {
      setError(t("validation.password"));
      return;
    }
    setSubmitting(true);
    setError(null);
    const failure = await onConfirm(password);
    setSubmitting(false);
    if (failure) {
      setError(failure);
      return;
    }
    setPassword("");
    onClose();
  }

  return (
    <BottomSheet
      visible={visible}
      title={t("biometricSheet.title")}
      onClose={onClose}
      dismissible={!submitting}
    >
      <View style={styles.body}>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {t("biometricSheet.body", { email })}
        </Text>
        <TextField
          label={t("auth.password")}
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            setError(null);
          }}
          error={error ?? undefined}
          secure
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
        />
        <Button
          label={t("offer.turnOn")}
          loading={submitting}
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
    textAlign: "center",
  },
});
