import { useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { formatWibDateTime } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/use-reduce-motion";

import { formatSample, sampleTime, type Trend } from "../trend";
import { TrendChart } from "./trend-chart";

// Between the track and the sliding thumb.
const PADDING = 3;

// One chart at a time, picked with the segmented control, so the line gets the full
// width of the phone instead of two cramped charts side by side.
export function TrendCard({
  trends,
  lastReadingAt,
}: {
  trends: Trend[];
  // When the newest reading the API kept arrived, ISO. Null before the first one.
  lastReadingAt: string | null;
}) {
  const colors = useColors();
  const t = useT();
  const [activeId, setActiveId] = useState(trends[0].id);
  // Null shows the latest sample; a number is the sample the user picked.
  const [picked, setPicked] = useState<number | null>(null);

  const trend = trends.find(({ id }) => id === activeId) ?? trends[0];
  const count = trend.values.length;
  const index = picked ?? count - 1;

  const reduceMotion = useReduceMotion();
  const [slide] = useState(() => new Animated.Value(0));
  const [thumbWidth, setThumbWidth] = useState(0);

  function showTrend(id: Trend["id"]) {
    setActiveId(id);
    setPicked(null);
    const toValue = trends.findIndex((item) => item.id === id);
    if (reduceMotion) slide.setValue(toValue);
    else
      Animated.spring(slide, { toValue, stiffness: 200, damping: 18, mass: 1, useNativeDriver: true }).start();
  }

  // With nothing to chart in either series, the switch would change nothing, so it is left
  // out and the card says when the safe last reported instead.
  if (trends.every(({ values }) => values.length === 0)) {
    return (
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("mon.noTrend")}</Text>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {lastReadingAt
            ? t("mon.lastReading", { time: formatWibDateTime(t, lastReadingAt) })
            : t("mon.noReadingYet")}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View
        accessibilityRole="tablist"
        onLayout={({ nativeEvent }) =>
          setThumbWidth((nativeEvent.layout.width - PADDING * 2) / trends.length)
        }
        style={[styles.segments, { backgroundColor: colors.soft }]}
      >
        <Animated.View
          style={[
            styles.thumb,
            {
              width: thumbWidth,
              backgroundColor: colors.surface,
              boxShadow: colors.shadowSoft,
              transform: [{ translateX: Animated.multiply(slide, thumbWidth) }],
            },
          ]}
        />
        {trends.map(({ id, label }) => {
          const selected = id === trend.id;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => showTrend(id)}
              style={styles.segment}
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
    // Keeps the bounce inside the rounded track.
    overflow: "hidden",
    padding: PADDING,
    borderRadius: 12,
    borderCurve: "continuous",
  },
  thumb: {
    position: "absolute",
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: 9,
    borderCurve: "continuous",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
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
  emptyTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
  },
});
