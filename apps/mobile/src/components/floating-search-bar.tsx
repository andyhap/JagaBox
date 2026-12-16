import { GlassView } from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { Icon } from "@/components/icon";
import { SearchBar } from "@/components/search-bar";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { liquidGlass } from "@/lib/glass";
import { useT } from "@/lib/i18n";
import { TAB_BAR_COMPACT_DROP, useTabBarCompact, useTabBarInset } from "@/lib/tab-bar-inset";

const HEIGHT = 48;
const GAP = 8;
const SIDE = 20;
// Above the keyboard while typing, close to it.
const ABOVE_KEYBOARD = 8;
const settle = { stiffness: 300, damping: 30, mass: 1 } as const;

const CLEAR_HEIGHT = 34;
const STACK_GAP = 8;

/** How much the floating search bar adds to what a screen pads its content by. */
export const FLOATING_SEARCH_SPACE = HEIGHT + GAP;
/** What the Clear filters pill over the bar adds, while it shows. */
export const FLOATING_CLEAR_SPACE = CLEAR_HEIGHT + STACK_GAP;

/**
 * Search and the filters, floating just above the tab bar so they are in reach of the thumb
 * and stay there however far the list scrolls. It drops with the tab bar when that draws
 * in, and rides on top of the keyboard while typing. Place it last in a screen that fills
 * the window.
 */
export function FloatingSearchBar({
  value,
  placeholder,
  hint,
  onChangeText,
  filterCount,
  onOpenFilters,
  onClear,
}: {
  value: string;
  placeholder: string;
  // A short note over the field, such as how a half-typed reference must look.
  hint?: string;
  onChangeText: (value: string) => void;
  // How many filters are off their default, shown on the button.
  filterCount: number;
  onOpenFilters: () => void;
  // Given while anything is filtered: shows Clear filters over the bar.
  onClear?: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const tabBarInset = useTabBarInset();
  const compact = useTabBarCompact();
  // Follows the keyboard frame by frame, on the UI thread: height runs from 0 to minus the
  // keyboard's height, progress from 0 to 1.
  const keyboard = useReanimatedKeyboardAnimation();

  const rest = tabBarInset + GAP - (compact ? TAB_BAR_COMPACT_DROP : 0);
  const restLift = useSharedValue(rest);
  useEffect(() => {
    restLift.set(withSpring(rest, settle));
  }, [rest, restLift]);

  // Slides from its place over the tab bar to just above the keyboard as the keyboard comes up.
  // Driven by progress, so with the keyboard closed the height is ignored: some Android phones
  // report a leftover height while progress is 0, which lifted the bar far above the tab bar.
  const liftStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(
          keyboard.progress.value,
          [0, 1],
          [-restLift.value, keyboard.height.value - ABOVE_KEYBOARD],
        ),
      },
    ],
  }));

  const Surface = liquidGlass ? GlassView : View;
  const surface = [
    styles.surface,
    !liquidGlass && {
      backgroundColor: colors.surface,
      borderColor: colors.softStrong,
      boxShadow: colors.shadowFloat,
    },
  ];

  return (
    <View style={styles.layer}>
      <Animated.View style={[styles.stack, liftStyle]}>
        {hint || onClear ? (
          <View style={styles.top}>
            {hint ? (
              <View style={[styles.hint, { backgroundColor: colors.surface, boxShadow: colors.shadowSoft }]}>
                <Text style={[styles.hintText, { color: colors.textSecondary }]}>{hint}</Text>
              </View>
            ) : null}
            {onClear ? (
              <Surface style={[surface, styles.clear]}>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={{ top: 6, bottom: 6 }}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onClear();
                  }}
                  style={({ pressed }) => [styles.clearPress, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <Icon name="close" color={colors.brandDeep} size={11} weight="bold" />
                  <Text style={[styles.clearText, { color: colors.brandDeep }]}>{t("common.clearFilters")}</Text>
                </Pressable>
              </Surface>
            ) : null}
          </View>
        ) : null}
        <View style={styles.row}>
          <Surface style={[surface, styles.field]}>
            <SearchBar
              value={value}
              placeholder={placeholder}
              onChangeText={onChangeText}
              style={styles.search}
            />
          </Surface>
          <Surface style={[surface, styles.button]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.filtersA11y", { n: filterCount })}
              onPress={onOpenFilters}
              style={({ pressed }) => [styles.buttonPress, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Icon name="filter" color={colors.text} size={20} />
              {filterCount > 0 ? (
                <View style={[styles.badge, { backgroundColor: colors.brandFill }]}>
                  <Text style={[styles.badgeText, { color: colors.onBrand }]}>{filterCount}</Text>
                </View>
              ) : null}
            </Pressable>
          </Surface>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Touches beside the bar reach the list under it.
  layer: {
    ...StyleSheet.absoluteFill,
    pointerEvents: "box-none",
    justifyContent: "flex-end",
  },
  stack: {
    pointerEvents: "box-none",
    alignSelf: "center",
    width: "100%",
    maxWidth: 480 + 2 * SIDE,
    gap: STACK_GAP,
    paddingHorizontal: SIDE,
  },
  // The hint on the left, Clear filters on the right, over the field.
  top: {
    pointerEvents: "box-none",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  clear: {
    height: CLEAR_HEIGHT,
    borderRadius: CLEAR_HEIGHT / 2,
    marginLeft: "auto",
  },
  clearPress: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 12,
    paddingRight: 14,
  },
  clearText: {
    fontSize: 13,
    fontWeight: "600",
  },
  hint: {
    flexShrink: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderCurve: "continuous",
  },
  hintText: {
    fontSize: 13,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  surface: {
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "transparent",
    justifyContent: "center",
  },
  field: {
    flex: 1,
    paddingLeft: 4,
  },
  search: {
    backgroundColor: "transparent",
  },
  button: {
    width: HEIGHT,
  },
  buttonPress: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 6,
    right: 6,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
});
