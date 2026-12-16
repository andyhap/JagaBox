import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { css } from "react-native-reanimated";

import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/use-reduce-motion";

// CSS animations run on the UI thread and are declared once: no JS work per frame.

// A band of light crosses the pill, then rests for most of the cycle.
const sheen = css.keyframes({
  "0%": { transform: [{ translateX: -60 }, { rotate: "20deg" }] },
  "30%": { transform: [{ translateX: 240 }, { rotate: "20deg" }] },
  "100%": { transform: [{ translateX: 240 }, { rotate: "20deg" }] },
});

// The arrow dips once in the same cycle, after the light has passed.
const dip = css.keyframes({
  "0%": { transform: [{ translateY: 0 }] },
  "34%": { transform: [{ translateY: 0 }] },
  "42%": { transform: [{ translateY: 3 }] },
  "50%": { transform: [{ translateY: 0 }] },
  "100%": { transform: [{ translateY: 0 }] },
});

// Each loading dot rises and brightens in turn.
const wave = css.keyframes({
  "0%": { opacity: 0.4, transform: [{ translateY: 0 }] },
  "30%": { opacity: 1, transform: [{ translateY: -4 }] },
  "60%": { opacity: 0.4, transform: [{ translateY: 0 }] },
  "100%": { opacity: 0.4, transform: [{ translateY: 0 }] },
});

// The content eases in when it swaps between the label and the dots.
const enter = css.keyframes({
  from: { opacity: 0, transform: [{ scale: 0.9 }] },
  to: { opacity: 1, transform: [{ scale: 1 }] },
});

const DOTS = [0, 140, 280];

/**
 * "Load more" under a server list: a filled pill between two hairlines, marking the end of
 * what is loaded. Light sweeps across it now and then; while loading, dots ripple inside.
 */
export function LoadMoreButton({ loading, onPress }: { loading: boolean; onPress: () => void }) {
  const colors = useColors();
  const t = useT();
  const reduceMotion = useReduceMotion();
  const [pressed, setPressed] = useState(false);
  const still = reduceMotion ? styles.still : null;
  const line = [styles.line, { backgroundColor: colors.softStrong }];

  return (
    <View style={styles.row}>
      <View style={line} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={loading ? t("common.loading") : t("notifications.loadMore")}
        accessibilityState={{ busy: loading, disabled: loading }}
        disabled={loading}
        hitSlop={8}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
      >
        <Animated.View
          style={[
            styles.pill,
            {
              backgroundColor: colors.brandFill,
              boxShadow: pressed ? colors.shadowSoft : colors.shadowFocus,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            },
            styles.press,
          ]}
        >
          {!loading && !reduceMotion ? <Animated.View style={styles.sheen} /> : null}

          {loading ? (
            <Animated.View key="loading" style={[styles.content, styles.enter, still]}>
              <Text style={[styles.label, { color: colors.onBrand }]}>{t("common.loading")}</Text>
              <View style={styles.dots}>
                {DOTS.map((delay) => (
                  <Animated.View
                    key={delay}
                    style={[
                      styles.dot,
                      { backgroundColor: colors.onBrand, animationDelay: delay },
                      styles.wave,
                      still,
                    ]}
                  />
                ))}
              </View>
            </Animated.View>
          ) : (
            <Animated.View key="idle" style={[styles.content, styles.enter, still]}>
              <Text style={[styles.label, { color: colors.onBrand }]}>{t("notifications.loadMore")}</Text>
              <View style={styles.badge}>
                <Animated.View style={[styles.dip, still]}>
                  <Icon name="chevronDown" color={colors.onBrand} size={15} />
                </Animated.View>
              </View>
            </Animated.View>
          )}
        </Animated.View>
      </Pressable>
      <View style={line} />
    </View>
  );
}

const styles = css.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 6,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  pill: {
    // Wide enough for either label, so the pill keeps its size while loading.
    minWidth: 168,
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 23,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  press: {
    transitionProperty: "transform",
    transitionDuration: 160,
    transitionTimingFunction: "ease-out",
  },
  sheen: {
    position: "absolute",
    top: -20,
    bottom: -20,
    left: 0,
    width: 28,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    animationName: sheen,
    animationDuration: 3600,
    animationIterationCount: "infinite",
    animationTimingFunction: "ease-in-out",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  enter: {
    animationName: enter,
    animationDuration: 200,
    animationTimingFunction: "ease-out",
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  dip: {
    animationName: dip,
    animationDuration: 3600,
    animationIterationCount: "infinite",
    animationTimingFunction: "ease-in-out",
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 16,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  wave: {
    animationName: wave,
    animationDuration: 1000,
    animationIterationCount: "infinite",
    animationTimingFunction: "ease-in-out",
  },
  // The phone's Reduce Motion setting stops every animation here.
  still: {
    animationName: "none",
  },
});
