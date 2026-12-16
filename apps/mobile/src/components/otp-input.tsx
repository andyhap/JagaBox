import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text, TextInput } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// A code entered one digit per box. The boxes are only drawn: one transparent input
// lies over them and holds the whole value, so pasting, a code filled in from an SMS,
// and the delete key all work the way they do in any text field.
export function OtpInput({
  value,
  onChangeText,
  error,
  length = 6,
  label,
  onSubmitEditing,
  autoFocus = false,
}: {
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  length?: number;
  label: string;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
}) {
  const colors = useColors();
  const t = useT();
  const [focused, setFocused] = useState(false);

  // The box that takes the next digit. After the last digit it stays on the last box.
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <View style={styles.field}>
      <View style={styles.wrapper}>
        <View aria-hidden style={styles.row}>
          {Array.from({ length }, (_, index) => {
            const active = focused && index === activeIndex;
            return (
              <View
                key={index}
                style={[
                  styles.box,
                  {
                    backgroundColor: colors.surface,
                    borderColor: error
                      ? colors.critical
                      : active
                        ? colors.focusLine
                        : "transparent",
                    boxShadow: active && !error ? colors.shadowFocus : undefined,
                  },
                ]}
              >
                <Text style={[styles.digit, { color: colors.text }]}>
                  {value[index] ?? ""}
                </Text>
              </View>
            );
          })}
        </View>

        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? t("forgot.digits", { n: length })}
          value={value}
          // No maxLength: it would cut a pasted "123 456" before the caller drops the space.
          onChangeText={onChangeText}
          keyboardType="number-pad"
          // The platform fills these from a text message or the clipboard.
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          autoFocus={autoFocus}
          returnKeyType="done"
          onSubmitEditing={onSubmitEditing}
          // The digits stay in order, so the cursor always sits at the end.
          selection={{ start: value.length, end: value.length }}
          caretHidden
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
      </View>

      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: colors.critical }]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  wrapper: {
    position: "relative",
  },
  row: {
    flexDirection: "row",
    gap: 8,
  },
  box: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: 60,
    borderWidth: 1,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  digit: {
    fontSize: 26,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  // Over the boxes and invisible, so a tap anywhere on them opens the keyboard.
  input: {
    ...StyleSheet.absoluteFill,
    color: "transparent",
    opacity: 0.02,
  },
  message: {
    marginLeft: 4,
    fontSize: 13,
    lineHeight: 18,
  },
});
