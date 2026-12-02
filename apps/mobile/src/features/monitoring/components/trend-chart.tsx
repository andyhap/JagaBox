import * as Haptics from "expo-haptics";
import { useMemo, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
} from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { formatSample, sampleTime, type DemoTrend } from "../demo-data";

const HEIGHT = 176;
// The left gutter holds the highest and lowest sample beside their gridlines.
const PAD = { top: 16, right: 10, bottom: 16, left: 46 };
const AXIS_TIMES = ["00:00", "12:00", "24:00"];

const accessibilityActions = [{ name: "increment" }, { name: "decrement" }];

function geometry(values: number[], width: number) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const plotWidth = width - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const step = plotWidth / (values.length - 1);

  const points = values.map((value, index) => ({
    x: PAD.left + index * step,
    y: PAD.top + (1 - (value - min) / span) * plotHeight,
  }));
  const line = points.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
  const bottom = HEIGHT - PAD.bottom;
  const area = `${line} L${points[points.length - 1].x},${bottom} L${PAD.left},${bottom} Z`;

  return { min, max, step, points, line, area };
}

/**
 * One series over 24 hours. Touch and drag picks the nearest sample; screen readers
 * step through the samples with the adjustable actions.
 */
export function TrendChart({
  trend,
  index,
  highlighted,
  onSelect,
}: {
  trend: DemoTrend;
  // The sample marked on the line: the picked one, or the latest.
  index: number;
  // True once the user picked a sample, which adds the crosshair.
  highlighted: boolean;
  onSelect: (index: number) => void;
}) {
  const colors = useColors();
  const t = useT();
  const [width, setWidth] = useState(0);
  const count = trend.values.length;

  const plot = useMemo(
    () => (width > 0 ? geometry(trend.values, width) : null),
    [trend.values, width],
  );

  function select(next: number) {
    const clamped = Math.min(count - 1, Math.max(0, next));
    if (clamped === index && highlighted) return;
    if (Platform.OS !== "web") {
      Haptics.selectionAsync().catch(() => {});
    }
    onSelect(clamped);
  }

  function handleTouch(event: GestureResponderEvent) {
    if (plot) {
      select(Math.round((event.nativeEvent.locationX - PAD.left) / plot.step));
    }
  }

  function handleAccessibilityAction(event: AccessibilityActionEvent) {
    const delta = event.nativeEvent.actionName === "increment" ? 1 : -1;
    select(index + delta);
  }

  const label = t.text(trend.label);
  const value = `${formatSample(trend, trend.values[index])} ${trend.unit}`;
  const marker = plot?.points[index];

  return (
    <View>
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        // The chart takes every touch itself, so locationX is always relative to it.
        // A vertical swipe still hands the gesture back to the page scroll.
        onStartShouldSetResponder={() => true}
        onResponderGrant={handleTouch}
        onResponderMove={handleTouch}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("mon.chartA11y", {
          label,
          min: `${formatSample(trend, Math.min(...trend.values))} ${trend.unit}`,
          max: `${formatSample(trend, Math.max(...trend.values))} ${trend.unit}`,
        })}
        accessibilityValue={{ text: `${sampleTime(index, count)}, ${value}` }}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={handleAccessibilityAction}
        style={styles.plot}
      >
        {plot && marker && (
          <>
            <Svg width={width} height={HEIGHT}>
              {[PAD.top, HEIGHT / 2, HEIGHT - PAD.bottom].map((y) => (
                <Line
                  key={y}
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y}
                  y2={y}
                  stroke={colors.softStrong}
                  strokeWidth={1}
                />
              ))}
              <Path d={plot.area} fill={colors.brand} fillOpacity={0.1} />
              <Path
                d={plot.line}
                fill="none"
                stroke={colors.brand}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {highlighted && (
                <Line
                  x1={marker.x}
                  x2={marker.x}
                  y1={PAD.top}
                  y2={HEIGHT - PAD.bottom}
                  stroke={colors.textSecondary}
                  strokeWidth={1}
                />
              )}
              {/* The surface ring keeps the marker readable where it crosses the line. */}
              <Circle
                cx={marker.x}
                cy={marker.y}
                r={5}
                fill={colors.brand}
                stroke={colors.surface}
                strokeWidth={2}
              />
            </Svg>
            <Text style={[styles.extreme, { top: PAD.top - 8, color: colors.textSecondary }]}>
              {formatSample(trend, plot.max)}
              {trend.axisUnit}
            </Text>
            <Text
              style={[styles.extreme, { bottom: PAD.bottom - 8, color: colors.textSecondary }]}
            >
              {formatSample(trend, plot.min)}
              {trend.axisUnit}
            </Text>
          </>
        )}
      </View>

      <View aria-hidden style={styles.axis}>
        {AXIS_TIMES.map((time) => (
          <Text key={time} style={[styles.axisText, { color: colors.textSecondary }]}>
            {time}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: {
    height: HEIGHT,
    // Children never take the touch, so the responder measures from the chart itself.
    pointerEvents: "box-only",
  },
  extreme: {
    position: "absolute",
    left: 0,
    width: PAD.left - 8,
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ["tabular-nums"],
  },
  axis: {
    flexDirection: "row",
    justifyContent: "space-between",
    // Spans the plot, so 00:00 and 24:00 line up with its two ends.
    paddingLeft: PAD.left,
    paddingRight: PAD.right,
  },
  axisText: {
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
});
