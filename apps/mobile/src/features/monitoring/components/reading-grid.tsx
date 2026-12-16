import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { Icon, IconTile, type IconName } from "@/components/icon";
import { RollingText } from "@/components/rolling-text";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/use-reduce-motion";

import { formatSample, type SensorState, type Trend } from "../trend";
import { StateBadge } from "./state-badge";

export type Reading = {
  id: string;
  icon: IconName;
  name: string;
  detail: string;
  value: string | null;
  unit?: string;
  // Open door or unlocked lock: worth a second look, so its pill turns amber.
  alert?: boolean;
};

type Highlight = { id: string; key: string } | null | undefined;

const CLIMATE = new Set(["temperature", "humidity"]);
const SPARK_HEIGHT = 34;

/**
 * The latest readings. Temperature and humidity get a tile each, with the value, a 24-hour
 * sparkline and its range; door and lock are states, so they share one card as rows with a
 * pill. All four come in one telemetry message, so the state and time are shown once below.
 */
export function ReadingGrid({
  readings,
  state,
  note,
  readingAt,
  trends,
  highlight,
}: {
  readings: Reading[];
  state: SensorState;
  note: string;
  // WIB clock time of the telemetry message, or null with no reading yet.
  readingAt: string | null;
  trends: Trend[] | null;
  // The tile to blink once, e.g. the one tapped on the dashboard. `key` restarts the blink.
  highlight?: Highlight;
}) {
  const colors = useColors();
  const t = useT();
  const climate = readings.filter((reading) => CLIMATE.has(reading.id));
  const states = readings.filter((reading) => !CLIMATE.has(reading.id));

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {climate.map((reading) => (
          <ClimateTile
            key={reading.id}
            reading={reading}
            state={state}
            trend={trends?.find((trend) => trend.id === reading.id) ?? null}
            highlight={highlight}
          />
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        {states.map((reading, i) => (
          <StateRow key={reading.id} reading={reading} state={state} first={i === 0} highlight={highlight} />
        ))}
      </View>

      <View style={[styles.footer, { backgroundColor: colors.surface }]}>
        <View style={styles.footerTop}>
          <StateBadge state={state} />
          <Text style={[styles.readingAt, { color: colors.text }]}>
            {readingAt ? t("mon.readingAt", { time: readingAt }) : t("metric.noReading")}
          </Text>
        </View>
        <Text style={[styles.note, { color: colors.textSecondary }]}>{note}</Text>
      </View>
    </View>
  );
}

function ClimateTile({
  reading,
  state,
  trend,
  highlight,
}: {
  reading: Reading;
  state: SensorState;
  trend: Trend | null;
  highlight: Highlight;
}) {
  const colors = useColors();
  const t = useT();
  const dim = state !== "normal";
  const unit = reading.value !== null && reading.unit ? reading.unit : "";
  const values = trend?.values ?? [];
  const range =
    values.length > 0 && trend
      ? t("mon.range24h", {
          min: formatSample(trend, Math.min(...values)),
          max: formatSample(trend, Math.max(...values)),
          unit: trend.unit,
        })
      : t("mon.noTrendShort");

  return (
    <View
      accessible
      accessibilityLabel={`${reading.name}, ${reading.value ?? "—"}${unit ? ` ${unit}` : ""}, ${t(
        `mon.state.${state}`,
      )}. ${range}`}
      style={[styles.tile, { backgroundColor: colors.surface }]}
    >
      <Blink trigger={highlight?.id === reading.id ? highlight.key : null} radius={18} />
      <View style={styles.tileHead}>
        <Icon name={reading.icon} color={state === "unknown" ? colors.textSecondary : colors.brand} size={16} />
        <Text numberOfLines={1} style={[styles.tileName, { color: colors.textSecondary }]}>
          {reading.name}
        </Text>
      </View>

      <View style={styles.valueRow}>
        <RollingText
          text={reading.value ?? "—"}
          style={[styles.value, { color: dim ? colors.textSecondary : colors.text }]}
        />
        {unit ? <Text style={[styles.unit, { color: colors.textSecondary }]}>{unit}</Text> : null}
      </View>

      <Sparkline values={values} color={dim ? colors.neutral : colors.brand} />
      <Text numberOfLines={1} style={[styles.range, { color: colors.textSecondary }]}>
        {range}
      </Text>
    </View>
  );
}

function StateRow({
  reading,
  state,
  first,
  highlight,
}: {
  reading: Reading;
  state: SensorState;
  first: boolean;
  highlight: Highlight;
}) {
  const colors = useColors();
  const t = useT();
  const known = reading.value !== null;
  // Old states may no longer be true, so their dot goes grey instead of green or amber.
  const dot = !known || state !== "normal" ? colors.neutral : reading.alert ? colors.tile.warning : colors.tile.success;

  return (
    <View
      accessible
      accessibilityLabel={`${reading.name}, ${reading.value ?? "—"}, ${t(`mon.state.${state}`)}. ${reading.detail}`}
      style={styles.stateRow}
    >
      <Blink trigger={highlight?.id === reading.id ? highlight.key : null} radius={0} />
      <IconTile
        name={reading.id === "door" && reading.alert ? "doorOpen" : reading.icon}
        tone={state === "unknown" ? "neutral" : reading.alert && state === "normal" ? "warning" : "brand"}
        size={34}
      />
      <View
        style={[
          styles.stateText,
          !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.softStrong },
        ]}
      >
        <View style={styles.stateLabel}>
          <Text numberOfLines={1} style={[styles.stateName, { color: colors.text }]}>
            {reading.name}
          </Text>
          <Text numberOfLines={2} style={[styles.stateDetail, { color: colors.textSecondary }]}>
            {reading.detail}
          </Text>
        </View>
        <View style={[styles.pill, { backgroundColor: colors.soft }]}>
          <View style={[styles.pillDot, { backgroundColor: dot }]} />
          <RollingText
            text={reading.value ?? "—"}
            style={[styles.pillText, { color: state === "normal" ? colors.text : colors.textSecondary }]}
          />
        </View>
      </View>
    </View>
  );
}

// The 24-hour averages as a thin line with the latest point marked. Fewer than two points
// draw nothing, so the tile keeps its height.
function Sparkline({ values, color }: { values: number[]; color: string }) {
  const [width, setWidth] = useState(0);
  const pad = 3;

  let path = "";
  let last: { x: number; y: number } | null = null;
  if (width > 0 && values.length > 1) {
    const min = Math.min(...values);
    const span = Math.max(...values) - min || 1;
    const step = (width - pad * 2) / (values.length - 1);
    values.forEach((value, i) => {
      const x = pad + i * step;
      const y = pad + (1 - (value - min) / span) * (SPARK_HEIGHT - pad * 2);
      path += `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)} `;
      last = { x, y };
    });
  }
  const end = last as { x: number; y: number } | null;

  return (
    <View aria-hidden style={styles.spark} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {path ? (
        <Svg width={width} height={SPARK_HEIGHT}>
          <Path d={path} stroke={color} strokeWidth={1.75} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {end ? <Circle cx={end.x} cy={end.y} r={3} fill={color} /> : null}
        </Svg>
      ) : null}
    </View>
  );
}

// A brand-colored wash and outline that fades in and out twice, then stays off.
function Blink({ trigger, radius }: { trigger: string | null; radius: number }) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const level = useSharedValue(0);

  useEffect(() => {
    if (trigger === null) return;
    cancelAnimation(level);
    // Reduced motion: one steady highlight that fades out, no repeated flashing.
    level.set(
      reduceMotion
        ? withSequence(withTiming(1, { duration: 120 }), withTiming(1, { duration: 1200 }), withTiming(0, { duration: 400 }))
        : withSequence(
            withTiming(1, { duration: 220 }),
            withTiming(0.15, { duration: 260 }),
            withTiming(1, { duration: 220 }),
            withTiming(0.15, { duration: 260 }),
            withTiming(1, { duration: 220 }),
            withTiming(0, { duration: 500 }),
          ),
    );
  }, [trigger, reduceMotion, level]);

  const style = useAnimatedStyle(() => ({ opacity: level.value }));

  return (
    <Animated.View
      aria-hidden
      pointerEvents="none"
      style={[
        styles.blink,
        { borderRadius: radius, backgroundColor: colors.brand + "33", borderColor: colors.brand },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  blink: {
    ...StyleSheet.absoluteFill,
    borderWidth: 2,
    borderCurve: "continuous",
  },
  wrap: {
    gap: 12,
  },
  grid: {
    flexDirection: "row",
    gap: 12,
  },
  tile: {
    flex: 1,
    gap: 6,
    padding: 14,
    borderRadius: 18,
    borderCurve: "continuous",
  },
  tileHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tileName: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  value: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  unit: {
    marginLeft: 2,
    fontSize: 14,
    lineHeight: 27,
    fontWeight: "600",
  },
  spark: {
    height: SPARK_HEIGHT,
  },
  range: {
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  card: {
    overflow: "hidden",
    borderRadius: 18,
    borderCurve: "continuous",
  },
  stateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 14,
  },
  stateText: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingRight: 14,
  },
  stateLabel: {
    flex: 1,
    gap: 2,
  },
  stateName: {
    fontSize: 15,
    fontWeight: "600",
  },
  stateDetail: {
    fontSize: 12,
    lineHeight: 16,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pillText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  footer: {
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderCurve: "continuous",
  },
  footerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  readingAt: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  note: {
    fontSize: 12,
    lineHeight: 17,
  },
});
