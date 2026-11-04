import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { IconTile } from "@/components/icon";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import type { DemoMetric } from "../demo-data";

const TILE_WIDTH = 148;
const TILE_GAP = 10;

export function SensorStrip({ metrics }: { metrics: DemoMetric[] }) {
  const colors = useColors();
  const t = useT();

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
          accessibilityLabel={`${t.text(metric.label)}: ${t.text(metric.value)}${
            metric.unit ? ` ${metric.unit}` : ""
          }. ${t.text(metric.caption)}. ${t("dash.openMonitoring")}`}
          onPress={() => router.navigate("/monitoring")}
          style={({ pressed }) => [
            styles.tile,
            {
              backgroundColor: colors.surface,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <IconTile name={metric.icon} tone="brand" size={34} />
          <Text style={[styles.value, { color: colors.text }]}>
            {t.text(metric.value)}
            {metric.unit && (
              <Text style={[styles.unit, { color: colors.textSecondary }]}>
                {` ${metric.unit}`}
              </Text>
            )}
          </Text>
          <Text style={[styles.label, { color: colors.text }]}>
            {t.text(metric.label)}
          </Text>
          <Text style={[styles.caption, { color: colors.textSecondary }]}>
            {t.text(metric.caption)}
          </Text>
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
