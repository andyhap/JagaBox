import { GlassView } from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import androidBold from "expo-symbols/androidWeights/bold";
import androidSemiBold from "expo-symbols/androidWeights/semiBold";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { symbolSize } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { liquidGlass as glass } from "@/lib/glass";
import {
  TAB_BAR_COMPACT_DROP,
  expandTabBar,
  setTabBarHeight,
  useTabBarCompact,
} from "@/lib/tab-bar-inset";

type TabIcon = { ios: [off: string, on: string]; android: string };

// Outline when idle and solid when selected, like the iOS tab bar.
const tabIcons: Record<string, TabIcon> = {
  index: { ios: ["square.grid.2x2", "square.grid.2x2.fill"], android: "dashboard" },
  monitoring: { ios: ["waveform.path.ecg", "waveform.path.ecg"], android: "monitoring" },
  "alerts-events": { ios: ["bell", "bell.fill"], android: "notifications" },
  "camera-evidence": { ios: ["camera", "camera.fill"], android: "photo_camera" },
  settings: { ios: ["gearshape", "gearshape.fill"], android: "settings" },
};


// Heavier than the system default so the icons hold up on the glass. Android takes its
// weights as imported objects; a plain string only applies on iOS.
const iconWeight = {
  idle: { ios: "semibold", android: androidSemiBold },
  selected: { ios: "bold", android: androidBold },
} as const;

const SIDE = 20;
const PAD = 6;
const BORDER = StyleSheet.hairlineWidth;
const MAX_WIDTH = 480;
const ROW_HEIGHT = 56;
// Scrolled down, the bar draws in to icons only: shorter, and each tab this wide.
const COMPACT_ROW_HEIGHT = ROW_HEIGHT - TAB_BAR_COMPACT_DROP;
const COMPACT_TAB = 48;
// With the label shown the icon sits this much above the centre of the tab.
const ICON_LIFT = 8;
// The drop sits this far inside the edges of its tab.
const INSET = 2;
const LABEL_SIDE = INSET + 6;
// A rounded square rather than a capsule, so a long label stays inside its colour. The
// bar's corners follow it at the same distance.
const DROP_RADIUS = 16;
const PILL_RADIUS = DROP_RADIUS + INSET + PAD;

// Animations here follow the phone's reduce-motion setting on their own (Reanimated's
// default), jumping straight to the end when it is on.
const settle = { stiffness: 300, damping: 30, mass: 1 } as const;

// The indicator moves like a thick liquid: its leading edge flows to the new tab first and
// its trailing edge follows, so it draws out into one long drop and pulls itself back
// together. The further the jump, the longer the trailing edge takes, so Dashboard to
// Settings stretches further. Both springs are damped enough that nothing bounces.
function liquidSprings(distance: number) {
  const extra = Math.max(0, distance - 1);
  return {
    head: { stiffness: 260, damping: 29, mass: 1 },
    tail: { stiffness: 140 - extra * 15, damping: 24 - extra * 1.4, mass: 1 },
  } as const;
}

function symbolName(icon: TabIcon, selected: boolean): SymbolViewProps["name"] {
  // The names come from this file's own table, so the casts only satisfy the
  // symbol-name unions.
  return {
    ios: icon.ios[selected ? 1 : 0],
    android: icon.android,
    web: icon.android,
  } as SymbolViewProps["name"];
}

export function TabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const colors = useColors();
  const compact = useTabBarCompact();
  const count = state.routes.length;
  // The room the bar has across the screen, measured once the container is laid out.
  const [room, setRoom] = useState(0);
  const fullWidth = Math.min(room, MAX_WIDTH);
  const compactWidth = count * COMPACT_TAB + 2 * (PAD + BORDER);
  const fullTab = (fullWidth - 2 * (PAD + BORDER)) / count;
  const bottom = Math.max(insets.bottom - 6, 12);

  // 0 at full size, 1 drawn in.
  const progress = useSharedValue(0);
  // The drop's leading and trailing edges, in tabs from the first one.
  const head = useSharedValue(state.index);
  const tail = useSharedValue(state.index);
  const previousIndex = useRef(state.index);

  const tabWidth = useDerivedValue(() =>
    interpolate(progress.value, [0, 1], [fullTab, COMPACT_TAB]),
  );

  // Screens pad their content by the bar at full size, so drawing in never moves them.
  useEffect(() => {
    setTabBarHeight(ROW_HEIGHT + 2 * (PAD + BORDER) + bottom);
  }, [bottom]);

  useEffect(() => {
    progress.set(withSpring(compact ? 1 : 0, settle));
  }, [compact, progress]);

  useEffect(() => {
    const from = previousIndex.current;
    previousIndex.current = state.index;
    if (from === state.index) return;
    // A new tab opens at full size; its screen starts at the top.
    expandTabBar();
    const springs = liquidSprings(Math.abs(state.index - from));
    head.set(withSpring(state.index, springs.head));
    tail.set(withSpring(state.index, springs.tail));
  }, [state.index, head, tail]);

  const frameStyle = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [fullWidth, compactWidth]),
  }));
  const rowStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [ROW_HEIGHT, COMPACT_ROW_HEIGHT]),
  }));

  const Pill = glass ? GlassView : View;

  return (
    // Floats over the screen with nothing behind it; the screens pad their content by its height.
    <View
      onLayout={(event) => setRoom(event.nativeEvent.layout.width - 2 * SIDE)}
      style={[styles.container, { paddingBottom: bottom }]}
    >
      {room > 0 && (
        <Animated.View style={[styles.frame, frameStyle]}>
          <Pill
            style={[
              styles.pill,
              !glass && {
                backgroundColor: colors.surface,
                borderColor: colors.softStrong,
                // Android redraws a blurred shadow on every frame the bar resizes.
                ...(Platform.OS === "ios" && { boxShadow: colors.shadowFloat }),
              },
            ]}
          >
            <Animated.View style={[styles.row, rowStyle]}>
              <LiquidIndicator head={head} tail={tail} tabWidth={tabWidth} />

              {state.routes.map((route, index) => {
                const focused = state.index === index;

                function onPress() {
                  const event = emitter.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    if (Platform.OS !== "web") {
                      Haptics.selectionAsync().catch(() => {});
                    }
                    navigateToTab(route.key);
                  }
                }

                return (
                  <TabItem
                    key={route.key}
                    label={descriptors[route.key].options.title ?? route.name}
                    icon={tabIcons[route.name]}
                    focused={focused}
                    progress={progress}
                    labelWidth={Math.max(0, fullTab - 2 * LABEL_SIDE)}
                    onPress={onPress}
                    onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
                  />
                );
              })}
            </Animated.View>
          </Pill>
        </Animated.View>
      )}
    </View>
  );
}

// The indicator moves like a thick liquid: a block at the leading edge flows to the new
// tab, a block at the trailing edge lets go later, and a bar between them fills the gap,
// so the drop stretches over the tabs between and pulls itself back together. Everything
// moves by transform only (no layout, no shadow redrawn per frame), which keeps it smooth
// on Android. The pieces are one flat fill, so they read as a single shape with no seams;
// only the bar, which has no corners, is stretched.
function LiquidIndicator({
  head,
  tail,
  tabWidth,
}: {
  head: SharedValue<number>;
  tail: SharedValue<number>;
  tabWidth: SharedValue<number>;
}) {
  const colors = useColors();
  const fill = { backgroundColor: colors.brandFill };

  // A little thinner while drawn out, as a thick liquid would be.
  const thinning = useAnimatedStyle(() => ({
    transform: [
      {
        scaleY: interpolate(
          Math.abs(head.value - tail.value),
          [0, 1.5],
          [1, 0.9],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));
  const tailCap = useAnimatedStyle(() => ({
    width: tabWidth.value - 2 * INSET,
    transform: [{ translateX: tail.value * tabWidth.value + INSET }],
  }));
  const headCap = useAnimatedStyle(() => ({
    width: tabWidth.value - 2 * INSET,
    transform: [{ translateX: head.value * tabWidth.value + INSET }],
  }));
  // One tab wide, centred between the two blocks and stretched to reach both centres.
  const bridge = useAnimatedStyle(() => {
    const span = Math.abs(head.value - tail.value);
    const middle = (Math.min(head.value, tail.value) + 0.5 + span / 2) * tabWidth.value;
    return {
      width: tabWidth.value,
      transform: [
        { translateX: middle - tabWidth.value / 2 },
        // Never exactly 0: iOS cannot invert a zero scale.
        { scaleX: Math.max(span, 0.001) },
      ],
    };
  });

  return (
    <Animated.View aria-hidden style={[styles.indicator, thinning]}>
      <Animated.View style={[styles.bridge, fill, bridge]} />
      <Animated.View style={[styles.cap, fill, tailCap]} />
      <Animated.View style={[styles.cap, fill, headCap]} />
    </Animated.View>
  );
}

function TabItem({
  label,
  icon,
  focused,
  progress,
  labelWidth,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: TabIcon | undefined;
  focused: boolean;
  progress: SharedValue<number>;
  // Fixed, from the full-size tab: as the bar draws in, the text is not measured again.
  labelWidth: number;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const colors = useColors();
  // Pressed in, and the small bounce when the tab becomes the selected one.
  const press = useSharedValue(1);
  const pop = useSharedValue(1);
  const color = focused ? colors.onBrand : colors.textSecondary;

  useEffect(() => {
    if (!focused) return;
    pop.set(
      withSequence(
        withTiming(0.82, { duration: 0 }),
        withSpring(1, { stiffness: 320, damping: 18, mass: 1 }),
      ),
    );
  }, [focused, pop]);

  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  // The icon drops to the centre as the label fades, so the drawn-in bar shows icons only.
  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [-ICON_LIFT, 0]) },
      { scale: pop.value },
    ],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.5], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        press.set(withSpring(0.9, settle));
      }}
      onPressOut={() => {
        press.set(withSpring(1, settle));
      }}
      style={styles.tab}
    >
      <Animated.View style={[styles.tabBody, bodyStyle]}>
        {icon && (
          <Animated.View style={iconStyle}>
            <SymbolView
              aria-hidden
              name={symbolName(icon, focused)}
              {...symbolSize(22)}
              tintColor={color}
              weight={focused ? iconWeight.selected : iconWeight.idle}
              type="hierarchical"
            />
          </Animated.View>
        )}
        <Animated.View style={[styles.label, labelStyle]}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            maxFontSizeMultiplier={1.2}
            style={[
              styles.labelText,
              { width: labelWidth, color, fontWeight: focused ? "600" : "500" },
            ]}
          >
            {label}
          </Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Touches beside the pill reach the screen under it.
  container: {
    pointerEvents: "box-none",
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: SIDE,
  },
  frame: {
    alignSelf: "center",
  },
  pill: {
    padding: PAD,
    borderRadius: PILL_RADIUS,
    borderCurve: "continuous",
    borderWidth: BORDER,
    borderColor: "transparent",
  },
  row: {
    flexDirection: "row",
  },
  indicator: {
    ...StyleSheet.absoluteFill,
  },
  cap: {
    position: "absolute",
    top: INSET,
    bottom: INSET,
    left: 0,
    borderRadius: DROP_RADIUS,
    borderCurve: "continuous",
  },
  bridge: {
    position: "absolute",
    top: INSET,
    bottom: INSET,
    left: 0,
  },
  tab: {
    flex: 1,
  },
  tabBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  // Pinned to the bottom of the tab, so it can fade without moving the icon. Kept clear of
  // the indicator's rounded ends, where a full-width label would poke out of the colour.
  label: {
    position: "absolute",
    right: 0,
    bottom: 6,
    left: 0,
    alignItems: "center",
  },
  labelText: {
    fontSize: 10.5,
    textAlign: "center",
  },
});
