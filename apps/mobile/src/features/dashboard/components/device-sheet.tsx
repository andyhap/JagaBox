import { StyleSheet, View } from "react-native";

import { deviceStatus, type DeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

import { BottomSheet } from "@/components/bottom-sheet";
import { DeviceDetails } from "@/components/device-details";

export function DeviceSheet({
  visible,
  connection,
  onClose,
}: {
  visible: boolean;
  connection: DeviceConnection | null;
  onClose: () => void;
}) {
  const t = useT();

  return (
    <BottomSheet
      visible={visible}
      title={deviceStatus(connection, "esp32", t).name}
      onClose={onClose}
    >
      <View style={styles.content}>
        <DeviceDetails connection={connection} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 22,
  },
});
