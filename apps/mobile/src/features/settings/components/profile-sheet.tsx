import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { useColors } from "@/lib/colors";

import { accountService, type Account } from "../account-service";
import { errorMessage } from "../error-message";
import { fullNameError } from "../forms";
import { Avatar } from "./avatar";

// Mount with a fresh `key` each time it opens so the form starts from the saved profile.
export function ProfileSheet({
  visible,
  profile,
  canEdit,
  onClose,
  onSaved,
}: {
  visible: boolean;
  profile: Account;
  canEdit: boolean;
  onClose: () => void;
  onSaved: (profile: Account) => void;
}) {
  const colors = useColors();
  const [name, setName] = useState(profile.name);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const dirty = name.trim() !== profile.name;

  async function save() {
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
      setName(updated.name);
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
    <BottomSheet
      visible={visible}
      title="Profile"
      onClose={onClose}
      dismissible={!saving}
    >
      <View style={styles.body}>
        <View style={styles.identity}>
          <Avatar name={profile.name} size={64} />
          <Text style={[styles.role, { color: colors.textSecondary }]}>
            {profile.role === "master" ? "Master · Current account" : "Member"}
          </Text>
        </View>

        <TextField
          label="Full name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setSaved(false);
            setNameError(undefined);
          }}
          readOnly={!canEdit}
          error={nameError}
          hint={
            canEdit ? "Display name" : "Only the Master can change the name."
          }
          autoComplete="name"
          textContentType="name"
          returnKeyType="done"
          onSubmitEditing={canEdit && dirty ? save : undefined}
        />
        <TextField
          label="Email address"
          value={profile.email}
          readOnly
          hint="Email can't be changed yet."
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
            Profile saved.
          </Text>
        )}

        {canEdit && (
          <Button
            label="Save profile"
            loading={saving}
            disabled={!dirty}
            onPress={save}
          />
        )}
      </View>
    </BottomSheet>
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
