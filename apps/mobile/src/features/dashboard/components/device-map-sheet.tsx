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

// A drawing of the safe's front, not its wiring. The light on the door follows the controller.
function SafeIllustration({ controller }: { controller: MapState }) {
  const colors = useColors();
  const stateColor = useStateColor();
  const t = useT();

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t("map.diagram")}
      style={styles.safeWrap}
    >
      <View style={[styles.safe, { backgroundColor: colors.softStrong }]}>
        <View style={[styles.door, { backgroundColor: colors.surface, borderColor: colors.frame }]}>
          <View style={[styles.hinge, styles.hingeTop, { backgroundColor: colors.frame }]} />
          <View style={[styles.hinge, styles.hingeBottom, { backgroundColor: colors.frame }]} />

          <View style={[styles.keypad, { backgroundColor: colors.soft }]}>
            {Array.from({ length: 6 }, (_, index) => (
              <View key={index} style={[styles.key, { backgroundColor: colors.brand }]} />
            ))}
          </View>

          <View style={[styles.dial, { borderColor: colors.brand, backgroundColor: colors.soft }]}>
            <View style={[styles.spoke, { backgroundColor: colors.brand }]} />
            <View
              style={[styles.spoke, styles.spokeTurned, { backgroundColor: colors.brand }]}
            />
            <View style={[styles.hub, { backgroundColor: colors.brandFill }]} />
          </View>

          <View style={styles.safeText}>
            <Text style={[styles.safeLabel, { color: colors.text }]}>SmartSafe</Text>
            <Text style={[styles.safeCaption, { color: colors.textSecondary }]}>
              {t("map.caption")}
            </Text>
          </View>

          <View style={[styles.led, { backgroundColor: stateColor(controller) }]} />
        </View>
      </View>
      <View style={styles.feet}>
        <View style={[styles.foot, { backgroundColor: colors.softStrong }]} />
        <View style={[styles.foot, { backgroundColor: colors.softStrong }]} />
      </View>
    </View>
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
  const [selectedId, setSelectedId] = useState(cameraSensor.id);
  const selected = all.find((sensor) => sensor.id === selectedId) ?? cameraSensor;
  const controller = sides.find((sensor) => sensor.id === "esp32")?.state ?? "unknown";
  const online = all.filter((sensor) => sensor.state === "online").length;
  const summaryState: MapState =
    online === all.length ? "online" : controller === "online" ? "stale" : "offline";
  const reading =
    selected.state === "online" && selected.status !== selected.stateLabel ? selected.status : null;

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
        <View style={styles.camMarker}>
          <SensorMarker
            sensor={cameraSensor}
            selected={selected.id === cameraSensor.id}
            onPress={() => setSelectedId(cameraSensor.id)}
          />
        </View>
        <SafeIllustration controller={controller} />
      </View>

      <View style={styles.markers}>
        {sides.map((sensor) => (
          <View
            key={sensor.id}
            style={[styles.markerCell, sensor.id === "esp32" && styles.markerWide]}
          >
            <SensorMarker
              sensor={sensor}
              selected={selected.id === sensor.id}
              onPress={() => setSelectedId(sensor.id)}
            />
          </View>
        ))}
      </View>

      <View
        accessibilityLiveRegion="polite"
        style={[styles.detail, { backgroundColor: colors.surface }]}
      >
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
    marginTop: 16,
  },
  camMarker: {
    zIndex: 1,
    minWidth: 160,
    marginBottom: -24,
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
  markerWide: {
    flexBasis: "100%",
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
  safeWrap: {
    width: "100%",
    maxWidth: 280,
  },
  safe: {
    padding: 12,
    borderRadius: 24,
    borderCurve: "continuous",
  },
  door: {
    height: 150,
    borderRadius: 14,
    borderWidth: 1,
    borderCurve: "continuous",
  },
  hinge: {
    position: "absolute",
    left: -4,
    width: 6,
    height: 22,
    borderRadius: 3,
  },
  hingeTop: {
    top: 22,
  },
  hingeBottom: {
    bottom: 22,
  },
  keypad: {
    position: "absolute",
    top: 34,
    right: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    width: 36,
    rowGap: 6,
    columnGap: 8,
    padding: 8,
    borderRadius: 8,
  },
  key: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dial: {
    position: "absolute",
    top: 38,
    right: 72,
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 27,
    borderWidth: 3,
  },
  spoke: {
    position: "absolute",
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  spokeTurned: {
    transform: [{ rotate: "90deg" }],
  },
  hub: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  safeText: {
    position: "absolute",
    bottom: 14,
    left: 16,
  },
  safeLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  safeCaption: {
    marginTop: 2,
    fontSize: 11,
  },
  led: {
    position: "absolute",
    right: 16,
    bottom: 18,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  feet: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 28,
  },
  foot: {
    width: 34,
    height: 8,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
});
