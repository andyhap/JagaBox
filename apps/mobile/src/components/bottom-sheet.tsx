import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  PanResponder,
  Pressable,
  ScrollView,
  type ScrollViewProps,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DragScrollView } from "@/components/drag-scroll-view";
import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

const DISMISS_DISTANCE = 96;
const DISMISS_VELOCITY = 0.8;

async function slide(
  value: Animated.Value,
  toValue: number,
  onDone?: () => void,
) {
  const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
  Animated.timing(value, {
    toValue,
    duration: reduceMotion ? 0 : 260,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: true,
  }).start(() => onDone?.());
}

export function BottomSheet({
  visible,
  title,
  onClose,
  dismissible = true,
  dragContent = true,
  headerAccessory,
  footer,
  children,
}: {
  visible: boolean;
  title: string;
  // Shown beside the title, so it stays in view while the content scrolls.
  headerAccessory?: ReactNode;
  onClose: () => void;
  // False while an action is in flight, so it cannot be dismissed mid-way.
  dismissible?: boolean;
  // A downward swipe on the content, once it is scrolled to the top, closes the sheet too.
  // On by default; pass false for a sheet that must only close from its header or button.
  dragContent?: boolean;
  // Stays pinned under the scrolling content, for the sheet's main actions.
  footer?: ReactNode;
  children: ReactNode;
}) {
  const colors = useColors();
  const t = useT();
  const { bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [translateY] = useState(() => new Animated.Value(height));

  useEffect(() => {
    if (visible) {
      translateY.setValue(height);
      slide(translateY, 0);
    }
  }, [visible, height, translateY]);

  function dismiss() {
    if (dismissible) {
      slide(translateY, height, onClose);
    }
  }

  // The handle and header drag the sheet; its content does so too unless dragContent is false.
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          dismissible &&
          Math.abs(gesture.dy) > 4 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => {
          translateY.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > DISMISS_DISTANCE || gesture.vy > DISMISS_VELOCITY) {
            slide(translateY, height, onClose);
          } else {
            slide(translateY, 0);
          }
        },
        onPanResponderTerminate: () => {
          slide(translateY, 0);
        },
      }),
    [dismissible, height, onClose, translateY],
  );

  const contentProps: ScrollViewProps = {
    keyboardShouldPersistTaps: "handled",
    showsVerticalScrollIndicator: false,
    style: styles.content,
    contentContainerStyle: {
      paddingHorizontal: 16,
      paddingBottom: footer ? 16 : bottom + 20,
    },
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={dismiss}
    >
      {/* A Modal is outside the app's view tree, so gestures in it need their own root. */}
      <GestureHandlerRootView>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.root}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.scrim,
              opacity: translateY.interpolate({
                inputRange: [0, height],
                outputRange: [1, 0],
                extrapolate: "clamp",
              }),
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
            onPress={dismiss}
            style={styles.backdrop}
          />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.canvas,
              transform: [{ translateY }],
            },
          ]}
        >
          <View {...panResponder.panHandlers}>
            <View style={[styles.handle, { backgroundColor: colors.neutral }]} />
            <View style={styles.header}>
              <View style={styles.heading}>
                <Text
                  accessibilityRole="header"
                  style={[styles.title, { color: colors.text }]}
                >
                  {title}
                </Text>
                {headerAccessory}
              </View>
              {dismissible && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("common.close")}
                  onPress={dismiss}
                  style={({ pressed }) => [
                    styles.close,
                    {
                      backgroundColor: colors.softStrong,
                      opacity: pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  <Icon name="close" color={colors.textSecondary} size={18} />
                </Pressable>
              )}
            </View>
          </View>

          {dragContent && dismissible ? (
            <DragScrollView
              {...contentProps}
              onDrag={(distance) => translateY.setValue(distance)}
              onRelease={(distance, velocity) => {
                if (distance > DISMISS_DISTANCE || velocity > DISMISS_VELOCITY) dismiss();
                else slide(translateY, 0);
              }}
            >
              {children}
            </DragScrollView>
          ) : (
            <ScrollView {...contentProps}>{children}</ScrollView>
          )}
          {footer ? (
            <View
              style={[
                styles.footer,
                { paddingBottom: bottom + 12, borderTopColor: colors.softStrong },
              ]}
            >
              {footer}
            </View>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 720,
    maxHeight: "88%",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  handle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    marginTop: 8,
    borderRadius: 2,
    opacity: 0.5,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingLeft: 20,
    paddingRight: 12,
    paddingVertical: 8,
  },
  heading: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: "700",
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  close: {
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  content: {
    flexGrow: 0,
    flexShrink: 1,
  },
});
