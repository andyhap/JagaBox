import * as Haptics from "expo-haptics";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/use-reduce-motion";

import { formatSample, sampleTime, type Trend } from "../trend";
import { COUNT_DURATION } from "../use-count-up";
import { CountUp } from "./count-up";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const morphTiming = { duration: COUNT_DURATION, easing: Easing.out(Easing.cubic) };

// The y of a polyline at x, between its points and held flat past its ends.
function yAt(xs: number[], ys: number[], x: number) {
  if (xs.length === 0) return null;
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i += 1) {
    if (x <= xs[i]) {
      const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1);
      return ys[i - 1] + (ys[i] - ys[i - 1]) * t;
    }
  }
  return ys[ys.length - 1];
}

// The line part way from one shape to the next; both have a y for every x.
function morphLine(xs: number[], from: number[], to: number[], progress: number) {
  "worklet";
  let d = "";
  for (let i = 0; i < xs.length; i += 1) {
    const y = from[i] + (to[i] - from[i]) * progress;
    d += `${i ? "L" : "M"}${xs[i].toFixed(1)},${y.toFixed(1)}`;
  }
  return d;
}

const HEIGHT = 176;
// The left gutter holds the highest and lowest sample beside their gridlines.
const PAD = { top: 16, right: 10, bottom: 16, left: 46 };

const accessibilityActions = [{ name: "increment" }, { name: "decrement" }];

function geometry(values: number[], width: number) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const plotWidth = width - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const step = plotWidth / Math.max(1, values.length - 1);

  const points = values.map((value, index) => ({
    x: PAD.left + index * step,
    y: PAD.top + (1 - (value - min) / span) * plotHeight,
  }));
  return { min, max, step, points };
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
  trend: Trend;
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

  // Switching series morphs the line from what it shows now into the new one. New readings
  // and size changes redraw it at once.
  const reduceMotion = useReduceMotion();
  const xs = useSharedValue<number[]>([]);
  const fromY = useSharedValue<number[]>([]);
  const toY = useSharedValue<number[]>([]);
  const progress = useSharedValue(1);
  const shownId = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (!plot) return;
    const nextXs = plot.points.map((point) => point.x);
    const nextYs = plot.points.map((point) => point.y);
    const switching = shownId.current !== null && shownId.current !== trend.id && !reduceMotion;
    shownId.current = trend.id;

    if (switching) {
      const p = progress.get();
      const before = fromY.get();
      const now = toY.get().map((y, i) => before[i] + (y - before[i]) * p);
      const oldXs = xs.get();
      fromY.set(nextXs.map((x, i) => yAt(oldXs, now, x) ?? nextYs[i]));
    } else {
      fromY.set(nextYs);
    }
    xs.set(nextXs);
    toY.set(nextYs);
    if (switching) {
      progress.set(0);
      progress.set(withTiming(1, morphTiming));
    } else {
      progress.set(1);
    }
  }, [plot, trend.id, reduceMotion, xs, fromY, toY, progress]);

  const bottom = HEIGHT - PAD.bottom;
  // Built once a frame and shared by the line and the area under it.
  const line = useDerivedValue(() => morphLine(xs.value, fromY.value, toY.value, progress.value));
  const lineProps = useAnimatedProps(() => ({ d: line.value }));
  const areaProps = useAnimatedProps(() => {
    const last = xs.value[xs.value.length - 1] ?? PAD.left;
    return { d: line.value ? `${line.value}L${last},${bottom}L${PAD.left},${bottom}Z` : "" };
  });
  const markerProps = useAnimatedProps(() => {
    const from = fromY.value[index] ?? 0;
    const to = toY.value[index] ?? 0;
    return { cx: xs.value[index] ?? 0, cy: from + (to - from) * progress.value };
  });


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
        accessibilityValue={{ text: `${sampleTime(trend, index)}, ${value}` }}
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
              <AnimatedPath animatedProps={areaProps} fill={colors.brand} fillOpacity={0.1} />
              <AnimatedPath
                animatedProps={lineProps}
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
              <AnimatedCircle
                animatedProps={markerProps}
                r={5}
                fill={colors.brand}
                stroke={colors.surface}
                strokeWidth={2}
              />
            </Svg>
            <Text style={[styles.extreme, { top: PAD.top - 8, color: colors.textSecondary }]}>
              <CountUp value={plot.max} animateKey={trend.id} format={(value) => formatSample(trend, value)} />
              {trend.axisUnit}
            </Text>
            <Text
              style={[styles.extreme, { bottom: PAD.bottom - 8, color: colors.textSecondary }]}
            >
              <CountUp value={plot.min} animateKey={trend.id} format={(value) => formatSample(trend, value)} />
              {trend.axisUnit}
            </Text>
          </>
        )}
      </View>

      <View aria-hidden style={styles.axis}>
        {trend.axis.map((time, position) => (
          <Text key={position} style={[styles.axisText, { color: colors.textSecondary }]}>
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
