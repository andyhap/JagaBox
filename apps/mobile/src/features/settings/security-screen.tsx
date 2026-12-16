import { useState } from "react";
import { StyleSheet, Switch } from "react-native";

import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";

import { BiometricPasswordSheet } from "./components/biometric-password-sheet";
import { ChangePasswordSheet } from "./components/change-password-sheet";
import { SettingsPage } from "./components/settings-page";
import { useBiometricSetting } from "./use-biometric-setting";

export function SecurityScreen() {
  const colors = useColors();
  const t = useT();
  const user = useCurrentUser();
  const biometric = useBiometricSetting();
  const [changing, setChanging] = useState(false);
  const [askingPassword, setAskingPassword] = useState(false);
  // A new key restarts a sheet's form from scratch on every open.
  const [sheetKey, setSheetKey] = useState(0);

  function openChangePassword() {
    setSheetKey((key) => key + 1);
    setChanging(true);
  }

  // Turning it off needs nothing. Turning it on asks for the password first.
  function toggleBiometric() {
    if (biometric.state.status !== "ready" || biometric.busy) return;
    if (biometric.state.enabled) {
      void biometric.disable();
      return;
    }
    setSheetKey((key) => key + 1);
    setAskingPassword(true);
  }

  const ready = biometric.state.status === "ready" ? biometric.state : null;
  const enabled = ready?.enabled ?? false;
  const unavailable = ready !== null && !ready.available && !ready.enabled;

  return (
    <SettingsPage>
      <ListGroup>
        <ListRow
          first
          leading={<IconTile name="key" tone="brand" />}
          title={t("security.changePassword")}
          subtitle={t("security.changePasswordSub")}
          onPress={openChangePassword}
        />
        <ListRow
          showChevron={false}
          leading={<IconTile name="lock" tone="brand" />}
          title={t("security.biometric")}
          subtitle={
            unavailable
              ? t("security.biometricUnavailable")
              : t("security.biometricSub")
          }
          accessibilityLabel={t("security.biometricState", {
            state: enabled ? t("common.on") : t("common.off"),
          })}
          onPress={ready && !unavailable ? toggleBiometric : undefined}
          trailing={
            <Switch
              value={enabled}
              disabled={!ready || biometric.busy || unavailable}
              onValueChange={toggleBiometric}
              trackColor={{ true: colors.brandFill }}
            />
          }
        />
      </ListGroup>

      <Text style={[styles.note, { color: colors.textSecondary }]}>
        {t("security.biometricNote")}
      </Text>

      <ChangePasswordSheet
        key={`password-${sheetKey}`}
        visible={changing}
        onClose={() => setChanging(false)}
      />
      {user && (
        <BiometricPasswordSheet
          key={`biometric-${sheetKey}`}
          visible={askingPassword}
          email={user.email}
          onClose={() => setAskingPassword(false)}
          onConfirm={biometric.enable}
        />
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  note: {
    marginLeft: 4,
    fontSize: 13,
    lineHeight: 18,
  },
});
