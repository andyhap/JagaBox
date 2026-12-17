import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Icon, IconTile, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import type { DeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";
import type { Overview } from "@/lib/smartsafe";

import { mapSensors, type MapSensor, type MapState } from "../live-data";
import { SafeModel3D, type SafePart } from "./safe-model-3d";

const icons: Record<string, IconName> = {
  cam: "camera",
  esp32: "components",
  rfid: "rfid",
  sht31: "temperature",
  reed: "switch",
  mpu6050: "movement",
};

function useStateColor() {
  const colors = useColors();
  return (state: MapState) =>
    state === "online"
      ? colors.tile.success
      : state === "offline"
        ? colors.tile.critical
        : state === "stale"
          ? colors.tile.warning
          : colors.neutral;
}

function SensorMarker({
  sensor,
  selected,
  onPress,
}: {
  sensor: MapSensor;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const stateColor = useStateColor();
  const t = useT();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${t.text(sensor.label)}. ${sensor.stateLabel}. ${t.text(sensor.description)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.marker,
        {
          backgroundColor: selected ? colors.soft : colors.surface,
          borderColor: selected ? colors.brand : "transparent",
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon
        name={icons[sensor.id] ?? "components"}
        color={selected ? colors.brandDeep : colors.textSecondary}
        size={18}
      />
      <View style={styles.markerText}>
        <Text numberOfLines={1} style={[styles.markerLabel, { color: colors.text }]}>
          {t.text(sensor.label)}
        </Text>
        <View style={styles.markerState}>
          <View style={[styles.dot, { backgroundColor: stateColor(sensor.state) }]} />
          <Text numberOfLines={1} style={[styles.markerStateText, { color: colors.textSecondary }]}>
            {sensor.stateLabel}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export function DeviceMapSheet({
  visible,
  overview,
  connection,
  onClose,
}: {
  visible: boolean;
  overview: Overview | null;
  connection: DeviceConnection | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const stateColor = useStateColor();
  const t = useT();
  const { camera: cameraSensor, sides } = mapSensors(overview, connection, t);
  const all = [cameraSensor, ...sides];
  // Nothing chosen shows the whole safe; choosing the same part again clears the choice.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = all.find((sensor) => sensor.id === selectedId) ?? null;
  const toggle = (id: string) => setSelectedId((current) => (current === id ? null : id));
  const controller = sides.find((sensor) => sensor.id === "esp32")?.state ?? "unknown";
  const online = all.filter((sensor) => sensor.state === "online").length;
  const summaryState: MapState =
    online === all.length ? "online" : controller === "online" ? "stale" : "offline";
  const reading =
    selected?.state === "online" && selected.status !== selected.stateLabel
      ? selected.status
      : null;

  return (
    <BottomSheet visible={visible} title={t("dash.deviceMap")} onClose={onClose}>
      <View style={styles.summary}>
        <View style={[styles.summaryDot, { backgroundColor: stateColor(summaryState) }]} />
        <Text style={[styles.summaryText, { color: colors.text }]}>
          {t("map.summary", { n: online, total: all.length })}
        </Text>
      </View>
      <Text style={[styles.note, { color: colors.textSecondary }]}>{t("map.note")}</Text>

      <View style={styles.figure}>
        <SafeModel3D
          selected={(selected?.id as SafePart | undefined) ?? null}
          selectedLabel={selected ? t.text(selected.label) : ""}
          colorOf={(part) =>
            stateColor(all.find((sensor) => sensor.id === part)?.state ?? "unknown")
          }
          onSelect={toggle}
          accessibilityLabel={t("map.diagram")}
        />
        <Text style={[styles.note, styles.hint, { color: colors.textSecondary }]}>
          {t("map.rotateHint")}
        </Text>
      </View>

      <View style={styles.markers}>
        {all.map((sensor) => (
          <View key={sensor.id} style={styles.markerCell}>
            <SensorMarker
              sensor={sensor}
              selected={selected?.id === sensor.id}
              onPress={() => toggle(sensor.id)}
            />
          </View>
        ))}
      </View>

      <View
        accessibilityLiveRegion="polite"
        style={[styles.detail, { backgroundColor: colors.surface }]}
      >
        {selected ? (
          <View style={styles.detailHead}>
            <IconTile
              name={icons[selected.id] ?? "components"}
              tone={selected.state === "online" ? "brand" : "neutral"}
              size={36}
            />
            <View style={styles.detailTitle}>
              <Text style={[styles.detailName, { color: colors.text }]}>
                {t.text(selected.label)}
              </Text>
              <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                {t.text(selected.description)}
              </Text>
            </View>
            <View style={[styles.pill, { backgroundColor: colors.soft }]}>
              <View style={[styles.dot, { backgroundColor: stateColor(selected.state) }]} />
              <Text numberOfLines={1} style={[styles.pillText, { color: colors.text }]}>
                {selected.stateLabel}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={[styles.detailText, { color: colors.textSecondary }]}>
            {t("map.pickHint")}
          </Text>
        )}
        {reading ? (
          <Text style={[styles.reading, { color: colors.text, borderTopColor: colors.softStrong }]}>
            {reading}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.note, styles.stateNote, { color: colors.textSecondary }]}>
        {t("map.stateNote")}
      </Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 4,
    marginBottom: 4,
  },
  summaryDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  summaryText: {
    fontSize: 15,
    fontWeight: "600",
  },
  note: {
    marginHorizontal: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  figure: {
    alignItems: "center",
    marginTop: 8,
  },
  hint: {
    textAlign: "center",
  },
  marker: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  markerText: {
    flexShrink: 1,
  },
  markerLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  markerState: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  markerStateText: {
    flexShrink: 1,
    fontSize: 12,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  markers: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 16,
  },
  markerCell: {
    flexGrow: 1,
    flexBasis: "40%",
  },
  detail: {
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
  },
  detailHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  detailTitle: {
    flex: 1,
  },
  detailName: {
    fontSize: 16,
    fontWeight: "600",
  },
  detailText: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
  },
  reading: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    fontSize: 14,
    fontWeight: "500",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: 130,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  pillText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "600",
  },
  stateNote: {
    marginTop: 10,
  },
});
