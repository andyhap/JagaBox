import { DetailRow } from "@/components/detail-row";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import {
  boardName,
  deviceKinds,
  deviceStatus,
  diagnosticChecks,
  type DeviceConnection,
} from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

const checkIcon = {
  ok: { name: "check", tone: "success" },
  warning: { name: "warning", tone: "warning" },
  noData: { name: "info", tone: "neutral" },
} as const;

// The read-only sections of the web's Device Connection page, for Master and Member.
export function DeviceDetails({ connection }: { connection: DeviceConnection | null }) {
  const t = useT();
  const controller = deviceStatus(connection, "esp32", t);
  const safe = connection?.smart_safe;

  return (
    <>
      <ListGroup>
        <DetailRow first label={t("device.id")} value={safe?.device_id ?? "—"} />
        <DetailRow
          label={t("device.registration")}
          value={safe ? t(`device.registration.${safe.registration_status}`) : controller.label}
        />
        <DetailRow label={t("sheet.lastSync")} value={controller.lastSeen} />
      </ListGroup>

      {deviceKinds.map((kind) => {
        const board = deviceStatus(connection, kind, t);
        return (
          <Section key={kind} title={boardName(kind, t)}>
            <ListGroup>
              <DetailRow first label={t("device.status")} value={board.label} />
              <DetailRow label={t("device.heartbeat")} value={board.lastSeen} />
              <DetailRow label={t("device.firmware")} value={board.firmware} />
              <DetailRow label={t("device.rssi")} value={board.rssi} />
            </ListGroup>
          </Section>
        );
      })}

      {connection && (
        <Section title={t("device.diagnostics")}>
          <ListGroup>
            {diagnosticChecks(connection, t).map((check, i) => (
              <ListRow
                key={check.id}
                first={i === 0}
                showChevron={false}
                leading={<IconTile {...checkIcon[check.state]} />}
                title={check.name}
                subtitle={check.detail}
                value={t(`device.check.${check.state}`)}
              />
            ))}
          </ListGroup>
        </Section>
      )}
    </>
  );
}
