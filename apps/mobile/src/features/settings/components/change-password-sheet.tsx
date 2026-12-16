import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { IconTile } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { ChangePasswordForm } from "./change-password-form";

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
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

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
        <ChangePasswordForm
          currentLabel={t("changePassword.current")}
          onSubmittingChange={setSubmitting}
          onChanged={() => setDone(true)}
        />
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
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
