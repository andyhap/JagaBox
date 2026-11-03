import { StyleSheet, Text, View } from "react-native";

import { TestNotificationButton } from "@/components/test-notification-button";
import { useColors } from "@/lib/colors";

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

  return (
    <BottomSheet visible={visible} title={demoDevice.name} onClose={onClose}>
      <ListGroup>
        <DetailRow first label="Type" value={demoDevice.kind} />
        <DetailRow label="Status" value={demoDevice.status} />
        <DetailRow label="Last sync" value="Never" />
      </ListGroup>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        No live device connected. Device communication is not available yet.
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
