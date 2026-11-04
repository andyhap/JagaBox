import { StyleSheet, Text, View } from "react-native";

import { TestNotificationButton } from "@/components/test-notification-button";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { demoDevice } from "../demo-data";
import { BottomSheet } from "@/components/bottom-sheet";
import { DetailRow } from "@/components/detail-row";
import { ListGroup } from "@/components/list-group";

export function DeviceSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <BottomSheet visible={visible} title={demoDevice.name} onClose={onClose}>
      <ListGroup>
        <DetailRow first label={t("sheet.type")} value={t.text(demoDevice.kind)} />
        <DetailRow label={t("sheet.status")} value={t.text(demoDevice.status)} />
        <DetailRow label={t("sheet.lastSync")} value={t("sheet.never")} />
      </ListGroup>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        {t("sheet.noDevice")}
      </Text>
      <View style={styles.action}>
        <TestNotificationButton />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: 10,
    marginHorizontal: 14,
    fontSize: 13,
    lineHeight: 18,
  },
  action: {
    marginTop: 16,
  },
});
