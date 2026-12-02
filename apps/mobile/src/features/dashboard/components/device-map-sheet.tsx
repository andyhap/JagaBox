import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import type { Overview } from "@/lib/smartsafe";

import { mapSensors, type Sensor } from "../live-data";
import { BottomSheet } from "@/components/bottom-sheet";

function SensorMarker({
  sensor,
  selected,
  onPress,
}: {
  sensor: Sensor;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${t.text(sensor.label)}. ${t.text(sensor.description)}. ${sensor.status}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.marker,
        {
          backgroundColor: selected ? colors.brandFill : colors.surface,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.markerDot,
          { backgroundColor: selected ? colors.onBrand : colors.brand },
        ]}
      />
      <Text
        style={[
          styles.markerLabel,
          { color: selected ? colors.onBrand : colors.text },
        ]}
      >
        {t.text(sensor.label)}
      </Text>
    </Pressable>
  );
}

function SafeIllustration() {
  const colors = useColors();
  const t = useT();

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t("map.diagram")}
      style={[styles.safe, { backgroundColor: colors.softStrong }]}
    >
      <View style={[styles.safeBody, { backgroundColor: colors.surface }]}>
        <View style={[styles.safeDoor, { backgroundColor: colors.soft }]}>
          <View style={[styles.keypad, { backgroundColor: colors.brandFill }]}>
            {Array.from({ length: 6 }, (_, index) => (
              <View
                key={index}
                style={[styles.key, { backgroundColor: colors.onBrand }]}
              />
            ))}
          </View>

          <View style={styles.handle}>
            <View
              style={[styles.handleDial, { backgroundColor: colors.surface }]}
            />
            <View
              style={[styles.handleBar, { backgroundColor: colors.brand }]}
            />
            <View
              style={[styles.handleCross, { backgroundColor: colors.brand }]}
            />
          </View>

          <View style={styles.safeText}>
            <Text style={[styles.safeLabel, { color: colors.text }]}>
              SmartSafe
            </Text>
            <Text style={[styles.safeCaption, { color: colors.textSecondary }]}>
              {t("map.caption")}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export function DeviceMapSheet({
  visible,
  overview,
  onClose,
}: {
  visible: boolean;
  overview: Overview | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const { camera: cameraSensor, sides } = mapSensors(overview, t);
  const [selectedId, setSelectedId] = useState(cameraSensor.id);
  const selected = [cameraSensor, ...sides].find((sensor) => sensor.id === selectedId) ?? cameraSensor;

  return (
    <BottomSheet visible={visible} title={t("dash.deviceMap")} onClose={onClose}>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        {t("map.note")}
      </Text>

      <View style={styles.figure}>
        <View style={styles.camMarker}>
          <SensorMarker
            sensor={cameraSensor}
            selected={selected.id === cameraSensor.id}
            onPress={() => setSelectedId(cameraSensor.id)}
          />
        </View>
        <SafeIllustration />
      </View>

      <View style={styles.markers}>
        {sides.map((sensor) => (
          <View key={sensor.id} style={styles.markerCell}>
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
        <Text style={[styles.detailName, { color: colors.text }]}>
          {t.text(selected.label)}
        </Text>
        <Text style={[styles.detailText, { color: colors.textSecondary }]}>
          {t.text(selected.description)} · {selected.status}
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  note: {
    marginHorizontal: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  figure: {
    alignItems: "center",
    marginTop: 14,
  },
  camMarker: {
    zIndex: 1,
    marginBottom: -22,
  },
  marker: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
  },
  markerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  markerLabel: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "600",
  },
  markers: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14,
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
  detailName: {
    fontSize: 15,
    fontWeight: "600",
  },
  detailText: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
  },
  safe: {
    width: "100%",
    maxWidth: 278,
    padding: 14,
    borderRadius: 22,
  },
  safeBody: {
    padding: 12,
    borderRadius: 18,
  },
  safeDoor: {
    height: 132,
    borderRadius: 10,
  },
  keypad: {
    position: "absolute",
    top: 12,
    right: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    width: 33,
    rowGap: 6,
    columnGap: 7,
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: 6,
  },
  key: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  handle: {
    position: "absolute",
    top: 44,
    right: 26,
    width: 75,
    height: 40,
  },
  handleDial: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  handleBar: {
    position: "absolute",
    top: 16,
    left: 10,
    width: 65,
    height: 7,
    borderRadius: 2,
  },
  handleCross: {
    position: "absolute",
    top: 6,
    left: 40,
    width: 7,
    height: 28,
    borderRadius: 2,
  },
  safeText: {
    position: "absolute",
    bottom: 12,
    left: 12,
  },
  safeLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.2,
    textTransform: "uppercase",
  },
  safeCaption: {
    marginTop: 2,
    fontSize: 11,
  },
});
