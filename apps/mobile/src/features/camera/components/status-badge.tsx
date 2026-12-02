import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import type { UploadStatus } from "../demo-data";

// The word carries the status; the dot repeats it for a quick scan. The tile colors keep
// 3:1 against the white badge, and the text stays in the main text color.
export function StatusBadge({ status }: { status: UploadStatus }) {
  const colors = useColors();
  const t = useT();
  const dot =
    status === "uploaded"
      ? colors.tile.success
      : status === "pending"
        ? colors.tile.warning
        : colors.tile.critical;

  return (
    <View style={[styles.badge, { backgroundColor: colors.surface }]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={[styles.text, { color: colors.text }]}>
        {t(`camera.status.${status}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  text: {
    fontSize: 11,
    fontWeight: "600",
  },
});
