import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { accountService, type Account } from "../account-service";
import { errorMessage } from "../error-message";
import { fullNameError } from "../forms";
import { Avatar } from "./avatar";

// The form starts from the saved profile and keeps what is typed until it is saved.
export function ProfileForm({
  profile,
  canEdit,
  onSaved,
}: {
  profile: Account;
  canEdit: boolean;
  onSaved: (profile: Account) => void;
}) {
  const colors = useColors();
  const t = useT();
  // Null until the user types, so a refreshed profile shows its new name.
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? profile.name;
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const dirty = name.trim() !== profile.name;

  async function save() {
    if (saving) return;
    const message = fullNameError(name);
    setNameError(message);
    if (message) {
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await accountService.saveName(name);
      setDraft(null);
      onSaved(updated);
      setSaved(true);
    } catch (failure) {
      // The typed name stays in the field so it can be retried.
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.body}>
      <View style={styles.identity}>
        <Avatar name={profile.name} size={72} />
        <Text style={[styles.role, { color: colors.textSecondary }]}>
          {profile.role === "master" ? t("profile.masterCurrent") : t("common.member")}
        </Text>
      </View>

      <TextField
        label={t("profile.fullName")}
        value={name}
        onChangeText={(value) => {
          setDraft(value);
          setSaved(false);
          setNameError(undefined);
        }}
        readOnly={!canEdit}
        error={nameError}
        hint={canEdit ? t("profile.displayName") : t("profile.onlyMaster")}
        autoComplete="name"
        textContentType="name"
        returnKeyType="done"
        onSubmitEditing={canEdit && dirty ? save : undefined}
      />
      <TextField
        label={t("profile.email")}
        value={profile.email}
        readOnly
        hint={t("profile.emailHint")}
      />

      {error && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: colors.critical }]}
        >
          {error}
        </Text>
      )}
      {saved && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: colors.brandDeep }]}
        >
          {t("profile.saved")}
        </Text>
      )}

      {canEdit && (
        <Button
          label={t("profile.save")}
          loading={saving}
          disabled={!dirty}
          onPress={save}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 14,
  },
  identity: {
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  role: {
    fontSize: 14,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
});
