import { StyleSheet, View } from "react-native";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import type { DeviceState } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

import type { SensorState } from "../trend";

// The word carries the state; the dot repeats it for a quick scan. Every dot color keeps
// 3:1 against the badge in either theme, and the text uses the main text color because
// the secondary one falls under 4.5:1 on this fill.
export function StateBadge({ state }: { state: SensorState | DeviceState }) {
  const colors = useColors();
  const t = useT();

  return (
    <View style={[styles.badge, { backgroundColor: colors.soft }]}>
      <View
        style={[
          styles.dot,
          {
            backgroundColor:
              state === "normal" || state === "online"
                ? colors.tile.success
                : state === "offline"
                  ? colors.tile.critical
                  : state === "stale"
                    ? colors.tile.warning
                    : colors.neutral,
          },
        ]}
      />
      <Text style={[styles.text, { color: colors.text }]}>{t(`mon.state.${state}`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
  },
});
