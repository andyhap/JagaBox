import * as Haptics from "expo-haptics";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { symbolSize } from "@/components/icon";
import { useColors } from "@/lib/colors";

type TabIcon = { ios: [off: string, on: string]; android: string };

// Outline when idle and solid when selected, like the iOS tab bar.
const tabIcons: Record<string, TabIcon> = {
  index: { ios: ["square.grid.2x2", "square.grid.2x2.fill"], android: "dashboard" },
  monitoring: { ios: ["waveform.path.ecg", "waveform.path.ecg"], android: "monitoring" },
  "alerts-events": { ios: ["bell", "bell.fill"], android: "notifications" },
  "camera-evidence": { ios: ["camera", "camera.fill"], android: "photo_camera" },
  settings: { ios: ["gearshape", "gearshape.fill"], android: "settings" },
};

function symbolName(icon: TabIcon, selected: boolean): SymbolViewProps["name"] {
  // The names come from this file's own table, so the casts only satisfy the
  // symbol-name unions.
  return {
    ios: icon.ios[selected ? 1 : 0],
    android: icon.android,
    web: icon.android,
  } as SymbolViewProps["name"];
}

function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => subscription.remove();
  }, []);

  return reduceMotion;
}

export function TabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const [rowWidth, setRowWidth] = useState(0);
  const [indicatorX] = useState(() => new Animated.Value(0));
  // The indicator's first position is set in onLayout, before it is ever shown.
  const placedRef = useRef(false);

  const tabWidth = rowWidth / state.routes.length;

  function handleRowLayout(width: number) {
    if (!placedRef.current) {
      indicatorX.setValue(state.index * (width / state.routes.length));
      placedRef.current = true;
    }
    setRowWidth(width);
  }

  useEffect(() => {
    if (!tabWidth) {
      return;
    }
    const toValue = state.index * tabWidth;
    // With reduced motion, the indicator jumps instead of sliding.
    if (reduceMotion) {
      indicatorX.setValue(toValue);
      return;
    }
    Animated.spring(indicatorX, {
      toValue,
      stiffness: 280,
      damping: 26,
      mass: 1,
      useNativeDriver: true,
    }).start();
  }, [state.index, tabWidth, reduceMotion, indicatorX]);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.canvas,
          paddingBottom: Math.max(insets.bottom * 0.5, 10),
        },
      ]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: colors.surface,
            boxShadow: colors.shadowPanel,
          },
        ]}
      >
        <View
          style={styles.row}
          onLayout={(event) => handleRowLayout(event.nativeEvent.layout.width)}
        >
          {tabWidth > 0 && (
            <Animated.View
              aria-hidden
              style={[
                styles.indicator,
                { width: tabWidth, transform: [{ translateX: indicatorX }] },
              ]}
            >
              <View
                style={[styles.indicatorFill, { backgroundColor: colors.softStrong }]}
              />
            </Animated.View>
          )}

          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const label = options.title ?? route.name;
            const icon = tabIcons[route.name];
            const color = focused ? colors.brandDeep : colors.textSecondary;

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
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: focused }}
                onPress={onPress}
                onLongPress={() =>
                  emitter.emit({ type: "tabLongPress", target: route.key })
                }
                android_ripple={{ color: colors.softStrong, borderless: true }}
                style={({ pressed }) => [
                  styles.tab,
                  { opacity: pressed && Platform.OS === "ios" ? 0.6 : 1 },
                ]}
              >
                {icon && (
                  <SymbolView
                    aria-hidden
                    name={symbolName(icon, focused)}
                    {...symbolSize(22)}
                    tintColor={color}
                    weight={focused ? "semibold" : "regular"}
                    type="hierarchical"
                  />
                )}
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.label,
                    { color, fontWeight: focused ? "700" : "500" },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  pill: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 520,
    padding: 6,
    borderRadius: 34,
    borderCurve: "continuous",
  },
  row: {
    flexDirection: "row",
    height: 56,
  },
  indicator: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
  },
  indicatorFill: {
    flex: 1,
    margin: 2,
    borderRadius: 28,
    borderCurve: "continuous",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 2,
  },
  label: {
    fontSize: 10.5,
  },
});
