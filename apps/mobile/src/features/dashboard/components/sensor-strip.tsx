import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { wibParts } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import { readingsAreOld, type Overview } from "@/lib/smartsafe";
import { useReduceMotion } from "@/lib/use-reduce-motion";

import { RollingText } from "@/components/rolling-text";

type Metric = { id: string; icon: IconName; label: string; value: string | null; unit?: string; caption: string };

// Door, temperature, humidity, and lock in one slim row. The lock replaces Movement.
// Old values (Stale, Offline) are dimmed and one line under the row says why; each
// cell's full caption is still read out to screen readers.
export function SensorStrip({ overview }: { overview: Overview | null }) {
  const colors = useColors();
  const t = useT();
  const telemetry = overview?.telemetry ?? null;
  const old = readingsAreOld(overview);
  const time = telemetry ? wibParts(telemetry.received_at).time : "";
  const caption = (source: string) =>
    !telemetry ? t("metric.noReading") : telemetry.stale ? t("metric.stale", { time }) : `${source} · ${time}`;
  const sht = (value: number | null | undefined, digits: number) =>
    value === null || value === undefined ? null : value.toFixed(digits);

  const metrics: Metric[] = [
    {
      id: "door",
      icon: "door",
      label: t("metric.door"),
      value: telemetry ? t(telemetry.door === "open" ? "metric.open" : "metric.closed") : null,
      caption: caption(t("sensor.reedSwitch")),
    },
    {
      id: "temperature",
      icon: "temperature",
      label: t("metric.temperature"),
      value: sht(telemetry?.temperature_c, 1),
      unit: "°C",
      caption: telemetry && telemetry.temperature_c === null ? t("metric.noValid") : caption("SHT31"),
    },
    {
      id: "humidity",
      icon: "humidity",
      label: t("metric.humidity"),
      value: sht(telemetry?.humidity_pct, 0),
      unit: "%",
      caption: telemetry && telemetry.humidity_pct === null ? t("metric.noValid") : caption("SHT31"),
    },
    {
      id: "lock",
      icon: "lock",
      label: t("metric.lock"),
      value: telemetry ? t(telemetry.lock === "locked" ? "metric.locked" : "metric.unlocked") : null,
      caption: caption(t("metric.lockSource")),
    },
  ];
  const footnote = !telemetry ? t("metric.noReading") : old ? t("metric.stale", { time }) : null;

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <View style={styles.row}>
          {metrics.map((metric, i) => (
            <Pressable
              key={metric.id}
              accessibilityRole="button"
              accessibilityLabel={`${metric.label}: ${metric.value ?? t("state.noData")}${
                metric.value !== null && metric.unit ? ` ${metric.unit}` : ""
              }. ${metric.caption}. ${t("dash.openMonitoring")}`}
              // `at` changes on every tap, so tapping the same cell again blinks it again.
              onPress={() =>
                router.navigate({ pathname: "/monitoring", params: { metric: metric.id, at: String(Date.now()) } })
              }
              style={({ pressed }) => [
                styles.cell,
                i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.softStrong },
                pressed && { backgroundColor: colors.softStrong },
              ]}
            >
              {metric.id === "door" ? (
                <DoorIcon
                  open={telemetry?.door === "open"}
                  color={!telemetry || old ? colors.textSecondary : telemetry.door === "open" ? colors.tile.warning : colors.brand}
                />
              ) : (
                <Icon name={metric.icon} color={telemetry && !old ? colors.brand : colors.textSecondary} size={18} />
              )}
              <View style={styles.valueRow}>
                <RollingText
                  text={metric.value ?? "—"}
                  style={[styles.value, { color: old ? colors.textSecondary : colors.text }]}
                />
                {metric.value !== null && metric.unit ? (
                  <Text style={[styles.unit, { color: colors.textSecondary }]}>{metric.unit}</Text>
                ) : null}
              </View>
              <Text numberOfLines={1} style={[styles.label, { color: colors.textSecondary }]}>
                {metric.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {footnote ? (
          <Text
            aria-hidden
            style={[styles.footnote, { color: colors.textSecondary, borderTopColor: colors.softStrong }]}
          >
            {footnote}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// The door symbol swings open on its hinge when the door opens, and back when it closes.
// Nothing moves on the first render; Reduce Motion swaps the symbol without the swing.
function DoorIcon({ open, color }: { open: boolean; color: string }) {
  const reduceMotion = useReduceMotion();
  const swing = useSharedValue(0);
  const shown = useRef(open);
  const [name, setName] = useState<IconName>(open ? "doorOpen" : "door");

  useEffect(() => {
    if (shown.current === open) return;
    shown.current = open;
    if (reduceMotion) {
      // No swing: the symbol is swapped at once.
      swing.set(
        withTiming(0, { duration: 0 }, () => scheduleOnRN(setName, open ? "doorOpen" : "door")),
      );
      return;
    }
    // Turn edge-on, swap the symbol while it is hidden, then turn back with a small overshoot.
    swing.set(
      withSequence(
        withTiming(open ? -80 : 80, { duration: 180, easing: Easing.in(Easing.quad) }, (done) => {
          if (done) scheduleOnRN(setName, open ? "doorOpen" : "door");
        }),
        withTiming(open ? 12 : -8, { duration: 220, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 180 }),
      ),
    );
  }, [open, reduceMotion, swing]);

  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 200 }, { rotateY: `${swing.value}deg` }],
  }));

  return (
    <Animated.View style={style}>
      <Icon name={name} color={color} size={18} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
  },
  card: {
    overflow: "hidden",
    borderRadius: 18,
    borderCurve: "continuous",
  },
  row: {
    flexDirection: "row",
  },
  cell: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 12,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  value: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  unit: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "500",
  },
  label: {
    fontSize: 11,
    fontWeight: "500",
  },
  footnote: {
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    textAlign: "center",
    fontSize: 11,
  },
});
