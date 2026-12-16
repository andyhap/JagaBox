import { useEffect } from "react";
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { ListGroup } from "@/components/list-group";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// A placeholder block that pulses while its content loads. Reanimated skips the pulse when
// the phone's reduce-motion setting is on.
export function Skeleton({
  width = "100%",
  height,
  radius = 8,
  style,
}: {
  width?: DimensionValue;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.set(withRepeat(withTiming(0.45, { duration: 800 }), -1, true));
  }, [pulse]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      aria-hidden
      style={[
        { width, height, borderRadius: radius, backgroundColor: colors.softStrong },
        animated,
        style,
      ]}
    />
  );
}

/** Stands in for a ListGroup of rows: an icon tile and two lines each. */
export function SkeletonRows({ count = 3 }: { count?: number }) {
  const colors = useColors();
  const t = useT();

  return (
    <View accessible accessibilityLabel={t("common.loading")}>
      <ListGroup>
        {Array.from({ length: count }, (_, index) => (
          <View
            key={index}
            style={[
              styles.row,
              index > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.softStrong,
              },
            ]}
          >
            <Skeleton width={32} height={32} radius={9} />
            <View style={styles.lines}>
              <Skeleton width="62%" height={12} radius={6} />
              <Skeleton width="40%" height={10} radius={5} />
            </View>
          </View>
        ))}
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
  },
  lines: {
    flex: 1,
    gap: 8,
  },
});
