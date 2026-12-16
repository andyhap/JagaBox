import type { ComponentPropsWithRef } from "react";
import {
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  type StyleProp,
  type TextStyle,
} from "react-native";

import { useTextScale } from "@/lib/text-size";

// Only sizes a style sets are scaled. A nested Text without its own size inherits the
// already scaled size of its parent, so it is not scaled twice.
function scaled(style: StyleProp<TextStyle>, scale: number): StyleProp<TextStyle> {
  if (scale === 1) return style;
  const { fontSize, lineHeight } = StyleSheet.flatten(style) ?? {};
  if (fontSize === undefined && lineHeight === undefined) return style;
  return [
    style,
    {
      ...(fontSize !== undefined && { fontSize: fontSize * scale }),
      ...(lineHeight !== undefined && { lineHeight: lineHeight * scale }),
    },
  ];
}

/** React Native's Text, sized by the text size chosen in Settings. */
export function Text({ style, ...props }: ComponentPropsWithRef<typeof NativeText>) {
  return <NativeText {...props} style={scaled(style, useTextScale())} />;
}

/** React Native's TextInput, sized by the text size chosen in Settings. */
export function TextInput({ style, ...props }: ComponentPropsWithRef<typeof NativeTextInput>) {
  return <NativeTextInput {...props} style={scaled(style, useTextScale())} />;
}
