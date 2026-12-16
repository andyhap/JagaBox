import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  css,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";

import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/use-reduce-motion";

import { formatSample, type Trend } from "../trend";

// Between the track and the sliding thumb.
const PADDING = 4;
const icons: Record<Trend["id"], IconName> = { temperature: "temperature", humidity: "humidity" };

// Like the tab bar: the leading edge of the thumb moves first and the trailing edge catches
// up, so it stretches toward the new choice and settles without a bounce.
const springs = {
  lead: { stiffness: 520, damping: 40, mass: 1 },
  trail: { stiffness: 300, damping: 32, mass: 1 },
};

function Content({
  trend,
  textColor,
  subColor,
  iconColor,
  iconBackground,
}: {
  trend: Trend;
  textColor: string;
  subColor: string;
  iconColor: string;
  iconBackground: string;
}) {
  const t = useT();
  const latest = trend.values[trend.values.length - 1];
  return (
    <View style={styles.content}>
      <View style={[styles.iconWrap, { backgroundColor: iconBackground }]}>
        <Icon name={icons[trend.id]} color={iconColor} size={17} />
      </View>
      <View style={styles.texts}>
        <Text numberOfLines={1} style={[styles.label, { color: textColor }]}>
          {t.text(trend.label)}
        </Text>
        <Text numberOfLines={1} style={[styles.reading, { color: subColor }]}>
          {latest === undefined ? "—" : `${formatSample(trend, latest)} ${trend.unit}`}
        </Text>
      </View>
    </View>
  );
}

function Segment({
  trend,
  position,
  index,
  selected,
  onPress,
}: {
  trend: Trend;
  position: SharedValue<number>;
  index: number;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const t = useT();
  // The light version shows as the thumb passes under it, so the colours change with the
  // thumb instead of jumping at the tap.
  const onThumb = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(position.value - index), [0, 0.6], [1, 0], "clamp"),
  }));
  const offThumb = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(position.value - index), [0, 0.6], [0, 1], "clamp"),
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={t.text(trend.label)}
      onPress={onPress}
      style={styles.segment}
    >
      {({ pressed }) => (
        <Animated.View style={[styles.press, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
          <Animated.View style={offThumb}>
            <Content
              trend={trend}
              textColor={colors.textSecondary}
              subColor={colors.textSecondary}
              iconColor={colors.textSecondary}
              iconBackground={colors.surface}
            />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, onThumb]}>
            <Content
              trend={trend}
              textColor={colors.onBrand}
              subColor="rgba(255, 255, 255, 0.78)"
              iconColor={colors.onBrand}
              iconBackground="rgba(255, 255, 255, 0.18)"
            />
          </Animated.View>
        </Animated.View>
      )}
    </Pressable>
  );
}

/** The temperature / humidity switch above the trend chart. */
export function TrendSwitch({
  trends,
  activeId,
  onChange,
}: {
  trends: Trend[];
  activeId: Trend["id"];
  onChange: (id: Trend["id"]) => void;
}) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const active = Math.max(0, trends.findIndex(({ id }) => id === activeId));
  const head = useSharedValue(active);
  const tail = useSharedValue(active);
  const segmentWidth = useSharedValue(0);
  const last = useRef(active);

  useEffect(() => {
    if (last.current === active) return;
    last.current = active;
    if (reduceMotion) {
      head.set(active);
      tail.set(active);
      return;
    }
    head.set(withSpring(active, springs.lead));
    tail.set(withSpring(active, springs.trail));
  }, [active, reduceMotion, head, tail]);

  // Between the two edges, so a segment lights up as the middle of the thumb reaches it.
  const position = useDerivedValue(() => (head.value + tail.value) / 2);
  const thumbStyle = useAnimatedStyle(() => {
    const from = Math.min(head.value, tail.value);
    const span = Math.abs(head.value - tail.value);
    return {
      width: segmentWidth.value * (1 + span),
      transform: [{ translateX: from * segmentWidth.value }],
    };
  });

  return (
    <View
      accessibilityRole="tablist"
      onLayout={({ nativeEvent }) =>
        segmentWidth.set((nativeEvent.layout.width - PADDING * 2) / trends.length)
      }
      style={[styles.track, { backgroundColor: colors.soft }]}
    >
      <Animated.View
        style={[
          styles.thumb,
          { backgroundColor: colors.brandFill, boxShadow: colors.shadowFocus },
          thumbStyle,
        ]}
      >
        <View style={styles.sheen} />
      </Animated.View>
      {trends.map((trend, index) => (
        <Segment
          key={trend.id}
          trend={trend}
          index={index}
          position={position}
          selected={index === active}
          onPress={() => onChange(trend.id)}
        />
      ))}
    </View>
  );
}

const styles = css.create({
  track: {
    flexDirection: "row",
    padding: PADDING,
    borderRadius: 18,
    borderCurve: "continuous",
  },
  thumb: {
    position: "absolute",
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    overflow: "hidden",
    borderRadius: 14,
    borderCurve: "continuous",
  },
  // A soft highlight on the top half of the thumb, so it reads as raised.
  sheen: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "50%",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 58,
    paddingHorizontal: 8,
  },
  press: {
    transitionProperty: "transform",
    transitionDuration: 160,
    transitionTimingFunction: "ease-out",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconWrap: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  texts: {
    flexShrink: 1,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
  },
  reading: {
    marginTop: 1,
    fontSize: 12,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
});
