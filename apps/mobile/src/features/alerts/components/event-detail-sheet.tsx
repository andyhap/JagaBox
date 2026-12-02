import { StyleSheet, Text } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { DetailRow } from "@/components/detail-row";
import { ListGroup } from "@/components/list-group";
import { useColors } from "@/lib/colors";
import { formatWibDateTime } from "@/lib/dates";
import { useT } from "@/lib/i18n";

import type { DemoLogEvent } from "../demo-data";
import { severityKey } from "../format";

// No evidence viewer exists yet, so a referenced photo is named but never linked.
export function EventDetailSheet({
  event,
  onClose,
}: {
  event: DemoLogEvent | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <BottomSheet
      visible={event !== null}
      title={event ? t.text(event.title) : ""}
      onClose={onClose}
    >
      {event && (
        <>
          <Text style={[styles.description, { color: colors.text }]}>
            {t.text(event.description)}
          </Text>
          <ListGroup>
            <DetailRow first label={t("sheet.severity")} value={t(severityKey[event.severity])} />
            <DetailRow label={t("sheet.type")} value={t(`alerts.type.${event.type}`)} />
            <DetailRow label={t("sheet.source")} value={t.text(event.source)} />
            <DetailRow label={t("sheet.time")} value={formatWibDateTime(t, event.occurredAt)} />
            <DetailRow
              label={t("alerts.evidence")}
              value={event.hasEvidence ? t("alerts.evidenceSample") : t("alerts.evidenceNone")}
            />
          </ListGroup>
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {t("sheet.illustrativeEvent")}
          </Text>
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  description: {
    marginHorizontal: 4,
    marginBottom: 14,
    fontSize: 15,
    lineHeight: 21,
  },
  note: {
    marginTop: 10,
    marginHorizontal: 14,
    fontSize: 13,
    lineHeight: 18,
  },
});
