import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { formatSample, sampleTime, type Trend } from "../trend";
import { TrendChart } from "./trend-chart";

// One chart at a time, picked with the segmented control, so the line gets the full
// width of the phone instead of two cramped charts side by side.
export function TrendCard({ trends }: { trends: Trend[] }) {
  const colors = useColors();
  const t = useT();
  const [activeId, setActiveId] = useState(trends[0].id);
  // Null shows the latest sample; a number is the sample the user picked.
  const [picked, setPicked] = useState<number | null>(null);

  const trend = trends.find(({ id }) => id === activeId) ?? trends[0];
  const count = trend.values.length;
  const index = picked ?? count - 1;

  function showTrend(id: Trend["id"]) {
    setActiveId(id);
    setPicked(null);
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View accessibilityRole="tablist" style={[styles.segments, { backgroundColor: colors.soft }]}>
        {trends.map(({ id, label }) => {
          const selected = id === trend.id;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => showTrend(id)}
              style={[
                styles.segment,
                selected && { backgroundColor: colors.surface, boxShadow: colors.shadowSoft },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: selected ? colors.text : colors.textSecondary },
                ]}
              >
                {t.text(label)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {count === 0 ? (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>{t("mon.noTrend")}</Text>
      ) : (
      <>
      <View style={styles.header}>
        {/* Announced as the finger moves, so the value is heard as well as seen. */}
        <View accessibilityLiveRegion="polite" style={styles.reading}>
          <Text style={[styles.caption, { color: colors.textSecondary }]}>
            {picked === null
              ? t("mon.latest")
              : t("mon.sampleAt", { time: sampleTime(trend, index) })}
          </Text>
          <Text style={[styles.value, { color: colors.text }]}>
            {formatSample(trend, trend.values[index])}
            <Text style={[styles.unit, { color: colors.textSecondary }]}>
              {` ${trend.unit}`}
            </Text>
          </Text>
        </View>
        {picked !== null && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setPicked(null)}
            hitSlop={8}
            style={({ pressed }) => [styles.latest, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.latestText, { color: colors.brandDeep }]}>
              {t("mon.showLatest")}
            </Text>
          </Pressable>
        )}
      </View>

      <TrendChart
        trend={trend}
        index={index}
        highlighted={picked !== null}
        onSelect={setPicked}
      />

      <Text style={[styles.hint, { color: colors.textSecondary }]}>
        {t("mon.chartHint")}
      </Text>
      </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
    padding: 14,
    borderRadius: 18,
    borderCurve: "continuous",
  },
  segments: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 12,
    borderCurve: "continuous",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    borderRadius: 9,
    borderCurve: "continuous",
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  reading: {
    flexShrink: 1,
  },
  caption: {
    fontSize: 13,
    fontWeight: "500",
  },
  value: {
    marginTop: 2,
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  unit: {
    fontSize: 17,
    fontWeight: "500",
    letterSpacing: 0,
  },
  latest: {
    justifyContent: "center",
    minHeight: 44,
  },
  latestText: {
    fontSize: 14,
    fontWeight: "600",
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
  },
});
