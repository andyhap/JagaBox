import { useState } from "react";
import { StyleSheet, View, type StyleProp, type TextStyle } from "react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeOutDown,
  FadeOutUp,
  LayoutAnimationConfig,
} from "react-native-reanimated";

import { Text } from "@/components/text";

const DURATION = 260;

/**
 * Text whose changed characters roll in, like an odometer: only the characters that differ
 * move, the rest stay still. Numbers roll up when they rise and down when they fall; words
 * roll up. Nothing moves on the first render, and the system's Reduce Motion turns it off.
 */
export function RollingText({ text, style }: { text: string; style: StyleProp<TextStyle> }) {
  // The direction is worked out once per change, by comparing with the text shown before.
  const [last, setLast] = useState({ text, up: true });
  let up = last.up;
  if (last.text !== text) {
    const before = Number.parseFloat(last.text);
    const after = Number.parseFloat(text);
    up = Number.isNaN(before) || Number.isNaN(after) ? true : after >= before;
    setLast({ text, up });
  }

  const entering = (up ? FadeInDown : FadeInUp).duration(DURATION);
  const exiting = (up ? FadeOutUp : FadeOutDown).duration(DURATION);

  return (
    <LayoutAnimationConfig skipEntering>
      <View aria-hidden style={styles.row}>
        {Array.from(text).map((char, i) => (
          // The slot stays per position; the character inside is keyed by itself, so only a
          // changed character remounts and animates.
          <View key={i} style={styles.slot}>
            <Animated.View key={char} entering={entering} exiting={exiting}>
              <Text style={style}>{char}</Text>
            </Animated.View>
          </View>
        ))}
      </View>
    </LayoutAnimationConfig>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
  },
  slot: {
    overflow: "hidden",
  },
});
