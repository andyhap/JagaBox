import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type TextInputProps,
} from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { Text, TextInput } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

type PassThrough = Pick<
  TextInputProps,
  | "autoCapitalize"
  | "autoComplete"
  | "keyboardType"
  | "textContentType"
  | "returnKeyType"
  | "onSubmitEditing"
  | "maxLength"
>;

export function TextField({
  label,
  value,
  onChangeText,
  error,
  hint,
  secure = false,
  readOnly = false,
  icon,
  tint,
  ...input
}: PassThrough & {
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
  error?: string;
  hint?: string;
  secure?: boolean;
  readOnly?: boolean;
  // A glyph at the start of the field.
  icon?: IconName;
  // Color of the label and hint, for a backdrop where the default is too faint.
  tint?: string;
}) {
  const colors = useColors();
  const t = useT();
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? colors.critical
    : focused
      ? colors.focusLine
      : "transparent";

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: tint ?? colors.textSecondary }]}>
        {label}
      </Text>
      <View
        style={[
          styles.box,
          {
            backgroundColor: readOnly ? colors.soft : colors.surface,
            borderColor,
            boxShadow: focused && !error ? colors.shadowFocus : undefined,
          },
        ]}
      >
        {icon && (
          <View style={styles.icon}>
            <Icon
              name={icon}
              color={error ? colors.critical : colors.neutral}
              size={20}
            />
          </View>
        )}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          value={value}
          onChangeText={onChangeText}
          editable={!readOnly}
          secureTextEntry={secure && !revealed}
          autoCorrect={secure ? false : undefined}
          spellCheck={secure ? false : undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            { color: readOnly ? colors.textSecondary : colors.text },
          ]}
          {...input}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              revealed ? t("common.hidePassword") : t("common.showPassword")
            }
            hitSlop={8}
            onPress={() => setRevealed(!revealed)}
            style={styles.reveal}
          >
            <Icon
              name={revealed ? "eyeOff" : "eye"}
              color={colors.textSecondary}
              size={20}
            />
          </Pressable>
        )}
      </View>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: colors.critical }]}
        >
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.message, { color: tint ?? colors.textSecondary }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    marginLeft: 4,
    fontSize: 13,
    fontWeight: "600",
  },
  box: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingLeft: 14,
    borderWidth: 1,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontSize: 17,
  },
  reveal: {
    alignItems: "center",
    justifyContent: "center",
    width: 48,
    height: 48,
  },
  message: {
    marginLeft: 4,
    fontSize: 13,
    lineHeight: 18,
  },
});
