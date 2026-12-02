import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { DetailRow } from "@/components/detail-row";
import { ListGroup } from "@/components/list-group";
import { formatWibDateTime } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import {
  eventDetail,
  eventRef,
  eventTime,
  eventTitle,
  evidenceRef,
  severityKey,
  type DeviceEventItem,
} from "@/lib/smartsafe";

// One event from the server, shared by Dashboard and Alerts & Events.
export function EventSheet({
  event,
  onClose,
  showOpenAlerts = true,
}: {
  event: DeviceEventItem | null;
  onClose: () => void;
  showOpenAlerts?: boolean;
}) {
  const t = useT();
  const photo = event?.evidence[0];

  return (
    <BottomSheet visible={event !== null} title={event ? eventTitle(event.code, t) : ""} onClose={onClose}>
      {event && (
        <>
          <ListGroup>
            <DetailRow first label={t("sheet.severity")} value={t(severityKey[event.severity])} />
            <DetailRow label={t("sheet.source")} value={eventDetail(event, t)} />
            <DetailRow label={t("sheet.time")} value={formatWibDateTime(t, eventTime(event))} />
            {event.occurred_at === null ? (
              <DetailRow label={t("sheet.clock")} value={t("sheet.clockNotSynced")} />
            ) : null}
            <DetailRow label={t("sheet.reference")} value={eventRef(event.ref)} />
            <DetailRow
              label={t("alerts.evidence")}
              value={photo ? evidenceRef(photo.ref) : t("alerts.evidenceNone")}
            />
          </ListGroup>
          <View style={styles.actions}>
          {photo ? (
            <Button
              label={t("alerts.viewPhoto")}
              onPress={() => {
                onClose();
                router.navigate({ pathname: "/camera-evidence", params: { ref: photo.ref } });
              }}
            />
          ) : null}
          {showOpenAlerts ? (
            <Button
              variant="secondary"
              label={t("sheet.openAlerts")}
              onPress={() => {
                onClose();
                router.navigate({ pathname: "/alerts-events", params: { ref: event.ref } });
              }}
            />
          ) : null}
          </View>
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 10,
    marginTop: 16,
  },
});
