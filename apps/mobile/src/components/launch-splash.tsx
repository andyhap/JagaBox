import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// How long the session may take after the intro before a spinner says it is still going.
const SLOW_AFTER_MS = 900;

// Sits over the app while it starts. It takes over from the native splash on its first
// frame (same background, so the hand-off is invisible), brings the brand mark in, and
// fades away once `ready` says the first real screen can be shown underneath.
export function LaunchSplash({ ready }: { ready: boolean }) {
  const colors = useColors();
  const t = useT();
  const [mark] = useState(() => new Animated.Value(0));
  const [name] = useState(() => new Animated.Value(0));
  const [leave] = useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [slow, setSlow] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      setReduceMotion(reduce);
      if (reduce) {
        mark.setValue(1);
        name.setValue(1);
        setIntroDone(true);
        return;
      }
      Animated.parallel([
        Animated.timing(mark, {
          toValue: 1,
          duration: 520,
          easing: Easing.out(Easing.back(1.6)),
          useNativeDriver: true,
        }),
        Animated.timing(name, {
          toValue: 1,
          duration: 380,
          delay: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => setIntroDone(true));
    });
    return () => {
      cancelled = true;
    };
  }, [mark, name]);

  useEffect(() => {
    if (!introDone || ready) return;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [introDone, ready]);

  useEffect(() => {
    if (!introDone || !ready) return;
    Animated.timing(leave, {
      toValue: 1,
      duration: reduceMotion ? 150 : 340,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(() => setGone(true));
  }, [introDone, ready, leave, reduceMotion]);

  if (gone) return null;

  const growOnLeave = reduceMotion
    ? 1
    : leave.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <Animated.View
      accessible
      accessibilityLabel={t("common.loading")}
      pointerEvents={ready ? "none" : "auto"}
      onLayout={() => SplashScreen.hide()}
      style={[
        StyleSheet.absoluteFill,
        styles.screen,
        {
          backgroundColor: colors.canvas,
          opacity: leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        },
      ]}
    >
      <Animated.View style={[styles.brand, { transform: [{ scale: growOnLeave }] }]}>
        <Animated.View
          style={[
            styles.logo,
            {
              backgroundColor: colors.brand,
              boxShadow: colors.shadowPanel,
              opacity: mark,
              transform: [
                {
                  scale: mark.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.6, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={[styles.logoLetter, { color: colors.onBrand }]}>S</Text>
        </Animated.View>

        <Animated.Text
          style={[
            styles.name,
            {
              color: colors.text,
              opacity: name,
              transform: [
                {
                  translateY: name.interpolate({
                    inputRange: [0, 1],
                    outputRange: [10, 0],
                  }),
                },
              ],
            },
          ]}
        >
          SmartSafe
        </Animated.Text>
      </Animated.View>

      <View style={styles.status}>
        {slow && !ready ? <ActivityIndicator color={colors.brand} /> : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    zIndex: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    alignItems: "center",
    gap: 16,
  },
  logo: {
    alignItems: "center",
    justifyContent: "center",
    width: 76,
    height: 76,
    borderRadius: 22,
    borderCurve: "continuous",
  },
  logoLetter: {
    fontSize: 38,
    fontWeight: "700",
  },
  name: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  // Out of the flow, so the brand stays centred when the spinner appears.
  status: {
    position: "absolute",
    bottom: "22%",
    height: 24,
    justifyContent: "center",
  },
});
