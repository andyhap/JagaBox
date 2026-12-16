import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { Icon } from "@/components/icon";
import { useColors } from "@/lib/colors";
import type { DeviceState } from "@/lib/device-connection";
import { useReduceMotion } from "@/lib/use-reduce-motion";

const PULSE_MS = 1400;

// Icon and color repeat the stage that Hero prints below it. The ring spreads once per new
// heartbeat, so it only moves when a board has really been heard from.
export function StatusEmblem({
  stage,
  heartbeat,
}: {
  stage: DeviceState | "partial";
  heartbeat: string;
}) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  // 0 is the ring at the disc's edge, 1 is spread out and gone.
  const [pulse] = useState(() => new Animated.Value(1));
  const online = stage === "online" || stage === "partial";

  useEffect(() => {
    if (!online || reduceMotion) return;
    pulse.setValue(0);
    const animation = Animated.timing(pulse, {
      toValue: 1,
      duration: PULSE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
      pulse.setValue(1);
    };
  }, [heartbeat, online, reduceMotion, pulse]);

  const fill =
    stage === "online"
      ? colors.heroOnline
      : stage === "partial"
        ? colors.heroPartial
        : stage === "offline"
          ? colors.heroOffline
          : colors.heroSurface;
  const glyph = online || stage === "offline" ? colors.hero : colors.heroText;

  return (
    <View aria-hidden style={[styles.halo, { backgroundColor: colors.heroSurface }]}>
      <Animated.View
        style={[
          styles.pulse,
          {
            borderColor: fill,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
            transform: [
              { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) },
            ],
          },
        ]}
      />
      <View style={[styles.disc, { backgroundColor: fill }]}>
        <Icon name={online ? "online" : "offline"} color={glyph} size={38} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  halo: {
    alignItems: "center",
    justifyContent: "center",
    width: 112,
    height: 112,
    borderRadius: 56,
  },
  pulse: {
    position: "absolute",
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
  },
  disc: {
    alignItems: "center",
    justifyContent: "center",
    width: 84,
    height: 84,
    borderRadius: 42,
  },
});
