import { useState } from "react";
import { Alert } from "react-native";

import { Button } from "@/components/button";
import { DeviceDetails } from "@/components/device-details";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { apiRequest, errorMessage } from "@/lib/api/client";
import { formatWibDateTime } from "@/lib/dates";
import { boardName, deviceKinds, useDeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";

import { DeviceActionSheet, type DeviceAction } from "./components/device-action-sheet";
import { PageLoading, SettingsPage } from "./components/settings-page";

// Same rules as the web's Device Connection page. The Master sections are only hidden for
// usability: the API refuses a Member and leaves their data out of a Member's answer.
export function DeviceScreen() {
  const t = useT();
  const isMaster = useCurrentUser()?.role === "master";
  // A new version asks the API again at once.
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((current) => current + 1);
  const connection = useDeviceConnection(version);
  const [registering, setRegistering] = useState(false);
  const [action, setAction] = useState<DeviceAction | null>(null);
  const pin = connection?.safe_pin;
  const pinTime = pin?.status === "applied" ? pin.applied_at : pin?.set_at;

  async function register() {
    setRegistering(true);
    try {
      await apiRequest("POST", "/settings/device-connection/smart-safe");
    } catch (error) {
      Alert.alert(t("device.registerFailed"), errorMessage(error));
    }
    setRegistering(false);
    reload();
  }

  return (
    <SettingsPage>
      {!connection && <PageLoading label={t("common.loading")} />}
      {isMaster && connection && !connection.smart_safe && (
        <Button label={t("device.register")} loading={registering} onPress={register} />
      )}

      <DeviceDetails connection={connection} />

      {isMaster && connection?.smart_safe && (
        <Section title={t("device.provisioning")}>
          <ListGroup>
            {deviceKinds.flatMap((kind) => {
              const hasKey = connection.provisioning?.some(
                (board) => board.kind === kind && board.key_configured,
              );
              return (hasKey ? (["rotate", "revoke"] as const) : (["create"] as const)).map(
                (type) => (
                  <ListRow
                    key={`${kind}-${type}`}
                    first={kind === "esp32" && type !== "revoke"}
                    destructive={type === "revoke"}
                    leading={<IconTile name="key" tone={type === "revoke" ? "critical" : "brand"} />}
                    title={t(`device.key.${type}`)}
                    subtitle={`${boardName(kind, t)} · ${t(hasKey ? "device.key.configured" : "device.key.missing")}`}
                    onPress={() => setAction({ type, kind })}
                  />
                ),
              );
            })}
          </ListGroup>
        </Section>
      )}

      {isMaster && connection?.smart_safe && pin && (
        <Section title={t("device.pinTitle")}>
          <ListGroup>
            <ListRow
              first
              showChevron={false}
              leading={<IconTile name="info" tone="info" />}
              title={t(`device.pinStatus.${pin.status}`)}
              subtitle={t(`device.pinDetail.${pin.status}`, {
                time: pinTime ? formatWibDateTime(t, pinTime) : "—",
              })}
            />
            <ListRow
              leading={<IconTile name="lock" tone="brand" />}
              title={t("device.pinSet")}
              onPress={() => setAction({ type: "pin" })}
            />
          </ListGroup>
        </Section>
      )}

      {action && (
        <DeviceActionSheet action={action} onClose={() => setAction(null)} onChanged={reload} />
      )}
    </SettingsPage>
  );
}
