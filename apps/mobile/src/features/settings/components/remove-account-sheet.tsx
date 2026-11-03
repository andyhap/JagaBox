import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { useColors } from "@/lib/colors";

import { accountService, type Account } from "../account-service";
import { errorMessage } from "../error-message";
import { Avatar } from "./avatar";

// Mount with a fresh `key` each time it opens so an old error does not carry over.
export function RemoveAccountSheet({
  account,
  onClose,
  onRemoved,
}: {
  account: Account | null;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const colors = useColors();
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!account) {
      return;
    }
    setRemoving(true);
    setError(null);
    try {
      await accountService.removeAccount(account.id);
      onRemoved();
    } catch (failure) {
      // The account stays in the list until the backend confirms.
      setError(errorMessage(failure));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <BottomSheet
      visible={account !== null}
      title="Remove account"
      onClose={onClose}
      dismissible={!removing}
    >
      {account && (
        <View style={styles.body}>
          <Avatar name={account.name} size={64} />
          <Text style={[styles.heading, { color: colors.text }]}>
            {account.name}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            {account.email}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>
            This account will be deactivated and can no longer sign in. It is
            not deleted permanently, and its history is kept.
          </Text>
          {error && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.text, { color: colors.critical }]}
            >
              {error}
            </Text>
          )}
          <View style={styles.actions}>
            <Button
              variant="destructive"
              label="Remove account"
              loading={removing}
              onPress={remove}
            />
            <Button
              variant="secondary"
              label="Cancel"
              disabled={removing}
              onPress={onClose}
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
    gap: 8,
  },
  heading: {
    marginTop: 4,
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  actions: {
    alignSelf: "stretch",
    gap: 10,
    marginTop: 12,
  },
});
