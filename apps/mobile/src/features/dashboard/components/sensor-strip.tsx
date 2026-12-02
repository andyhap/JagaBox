import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { IconTile, type IconName } from "@/components/icon";
import { useColors } from "@/lib/colors";
import { wibParts } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import { readingsAreOld, type Overview } from "@/lib/smartsafe";

const TILE_WIDTH = 148;
const TILE_GAP = 10;

type Metric = { id: string; icon: IconName; label: string; value: string | null; unit?: string; caption: string };

// Door, temperature, humidity, and lock. The lock tile replaces Movement (JB-009 decisions).
// Old values (Stale, Offline) are dimmed and the caption says so.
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

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={TILE_WIDTH + TILE_GAP}
      contentContainerStyle={styles.strip}
    >
      {metrics.map((metric) => (
        <Pressable
          key={metric.id}
          accessibilityRole="button"
          accessibilityLabel={`${metric.label}: ${metric.value ?? t("state.noData")}${
            metric.value !== null && metric.unit ? ` ${metric.unit}` : ""
          }. ${metric.caption}. ${t("dash.openMonitoring")}`}
          onPress={() => router.navigate("/monitoring")}
          style={({ pressed }) => [
            styles.tile,
            { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <IconTile name={metric.icon} tone="brand" size={34} />
          <Text style={[styles.value, { color: colors.text, opacity: old ? 0.5 : 1 }]}>
            {metric.value ?? "—"}
            {metric.value !== null && metric.unit && (
              <Text style={[styles.unit, { color: colors.textSecondary }]}>{` ${metric.unit}`}</Text>
            )}
          </Text>
          <Text style={[styles.label, { color: colors.text }]}>{metric.label}</Text>
          <Text style={[styles.caption, { color: colors.textSecondary }]}>{metric.caption}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    gap: TILE_GAP,
    paddingHorizontal: 16,
  },
  tile: {
    width: TILE_WIDTH,
    padding: 14,
    borderRadius: 18,
  },
  value: {
    marginTop: 12,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.25,
  },
  unit: {
    fontSize: 14,
    fontWeight: "500",
    letterSpacing: 0,
  },
  label: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: "500",
  },
  caption: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
  },
});
