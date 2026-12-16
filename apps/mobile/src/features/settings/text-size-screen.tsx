import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text as NativeText,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { DetailRow } from "@/components/detail-row";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { setTextSize, textSizes, useTextSize } from "@/lib/text-size";

import { SettingsPage } from "./components/settings-page";

const THUMB = 28;
const TRACK = 4;
const SLIDER_HEIGHT = 44;
const settle = { stiffness: 320, damping: 32, mass: 1 } as const;
const accessibilityActions = [{ name: "increment" }, { name: "decrement" }];

// A choice applies at once. The preview is made of the app's own rows, so it shows exactly
// how the app reads at the chosen size.
export function TextSizeScreen() {
  const colors = useColors();
  const t = useT();
  const current = useTextSize();
  const index = textSizes.findIndex(({ code }) => code === current);
  const size = textSizes[index];
  const sizeText = `${t(size.label)} (${Math.round(size.scale * 100)}%)`;

  function choose(next: number) {
    const clamped = Math.min(textSizes.length - 1, Math.max(0, next));
    if (clamped === index) return;
    if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
    void setTextSize(textSizes[clamped].code);
  }

  return (
    <SettingsPage>
      <Section title={t("textSize.preview")}>
        <ListGroup>
          <ListRow
            first
            showChevron={false}
            leading={<IconTile name="door" tone="warning" />}
            title={t("textSize.previewTitle")}
            subtitle={t("textSize.previewBody")}
          />
          <ListRow
            showChevron={false}
            leading={<IconTile name="temperature" tone="brand" />}
            title={t("textSize.previewTemp")}
            subtitle={t("textSize.previewTempSource")}
            value={`${t("textSize.previewTempValue")} °C`}
          />
        </ListGroup>
      </Section>

      <View style={styles.group}>
        <ListGroup>
          <DetailRow first label={t("settings.textSize")} value={sizeText} />
          <View style={[styles.sliderRow, { borderTopColor: colors.softStrong }]}>
            {/* Fixed sizes on purpose: they mark the two ends whatever size is chosen. */}
            <NativeText aria-hidden style={[styles.smallA, { color: colors.textSecondary }]}>
              A
            </NativeText>
            <TextSizeSlider
              index={index}
              label={t("settings.textSize")}
              value={sizeText}
              onChange={choose}
            />
            <NativeText aria-hidden style={[styles.largeA, { color: colors.textSecondary }]}>
              A
            </NativeText>
          </View>
        </ListGroup>
        <Text style={[styles.note, { color: colors.textSecondary }]}>{t("textSize.hint")}</Text>
      </View>

      {current !== "default" && (
        <ListGroup>
          <Pressable
            accessibilityRole="button"
            onPress={() => choose(textSizes.findIndex(({ code }) => code === "default"))}
            android_ripple={{ color: colors.softStrong }}
            style={({ pressed }) => [
              styles.reset,
              pressed && Platform.OS === "ios" && { backgroundColor: colors.soft },
            ]}
          >
            <Text style={[styles.resetText, { color: colors.brandDeep }]}>
              {t("textSize.reset")}
            </Text>
          </Pressable>
        </ListGroup>
      )}
    </SettingsPage>
  );
}

/**
 * A track with a tick per size, in the style of the system slider. Tap anywhere or drag the
 * thumb; the size changes as the thumb passes each tick, and the thumb settles on the nearest
 * one when let go. Screen readers step through the sizes with the adjustable actions.
 */
function TextSizeSlider({
  index,
  label,
  value,
  onChange,
}: {
  index: number;
  label: string;
  value: string;
  onChange: (index: number) => void;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  // While the finger is down the thumb follows it, not the chosen size.
  const dragging = useRef(false);
  // Placed at once when first measured, so the thumb does not slide in on opening.
  const placed = useRef(false);
  const stops = textSizes.length;
  const span = Math.max(0, width - THUMB);
  const stopX = (i: number) => THUMB / 2 + (span * i) / (stops - 1);

  useEffect(() => {
    if (span === 0 || dragging.current) return;
    const target = THUMB / 2 + (span * index) / (stops - 1);
    x.set(placed.current ? withSpring(target, settle) : target);
    placed.current = true;
  }, [index, span, stops, x]);

  function follow(event: GestureResponderEvent) {
    if (span === 0) return;
    const px = Math.min(width - THUMB / 2, Math.max(THUMB / 2, event.nativeEvent.locationX));
    x.set(px);
    onChange(Math.round(((px - THUMB / 2) / span) * (stops - 1)));
  }

  function release() {
    dragging.current = false;
    x.set(withSpring(stopX(index), settle));
  }

  function handleAccessibilityAction(event: AccessibilityActionEvent) {
    onChange(index + (event.nativeEvent.actionName === "increment" ? 1 : -1));
  }

  const fillStyle = useAnimatedStyle(() => ({ width: Math.max(0, x.value - THUMB / 2) }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value - THUMB / 2 }],
  }));

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      // The slider takes every touch itself, so locationX is always relative to it. A
      // vertical swipe still hands the gesture back to the page scroll.
      onStartShouldSetResponder={() => true}
      onResponderGrant={(event) => {
        dragging.current = true;
        follow(event);
      }}
      onResponderMove={follow}
      onResponderRelease={release}
      onResponderTerminate={release}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={handleAccessibilityAction}
      style={styles.slider}
    >
      <View style={[styles.sliderInner, { opacity: width > 0 ? 1 : 0 }]}>
        <View style={[styles.track, { backgroundColor: colors.softStrong }]} />
        {textSizes.map((size, i) => (
          <View
            key={size.code}
            style={[styles.tick, { left: stopX(i) - 1, backgroundColor: colors.neutral }]}
          />
        ))}
        <Animated.View style={[styles.fill, { backgroundColor: colors.brandFill }, fillStyle]} />
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 8,
  },
  sliderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginHorizontal: 14,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  smallA: {
    fontSize: 13,
    fontWeight: "500",
  },
  largeA: {
    fontSize: 22,
    fontWeight: "500",
  },
  slider: {
    flex: 1,
    height: SLIDER_HEIGHT,
    justifyContent: "center",
  },
  // Nothing inside takes a touch, so the slider gets them all.
  sliderInner: {
    pointerEvents: "none",
    height: THUMB,
    justifyContent: "center",
  },
  track: {
    position: "absolute",
    right: THUMB / 2,
    left: THUMB / 2,
    height: TRACK,
    borderRadius: TRACK / 2,
  },
  tick: {
    position: "absolute",
    width: 2,
    height: 10,
    borderRadius: 1,
  },
  fill: {
    position: "absolute",
    left: THUMB / 2,
    height: TRACK,
    borderRadius: TRACK / 2,
  },
  // White in both themes with a soft shadow, like the system slider's knob.
  thumb: {
    position: "absolute",
    left: 0,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: "#FFFFFF",
    boxShadow: "0 2px 6px rgba(0, 0, 0, 0.2), 0 0 0 0.5px rgba(0, 0, 0, 0.08)",
  },
  note: {
    marginHorizontal: 16,
    fontSize: 13,
    lineHeight: 18,
  },
  reset: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  resetText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
