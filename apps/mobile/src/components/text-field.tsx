import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

import { Icon } from "@/components/icon";
import { useColors } from "@/lib/colors";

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
  ...input
}: PassThrough & {
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
  error?: string;
  hint?: string;
  secure?: boolean;
  readOnly?: boolean;
}) {
  const colors = useColors();
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? colors.critical
    : focused
      ? colors.brand
      : "transparent";

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>
        {label}
      </Text>
      <View
        style={[
          styles.box,
          {
            backgroundColor: readOnly ? colors.soft : colors.surface,
            borderColor,
          },
        ]}
      >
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
            accessibilityLabel={revealed ? "Hide password" : "Show password"}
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
        <Text style={[styles.message, { color: colors.textSecondary }]}>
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
    borderWidth: 2,
    borderRadius: 14,
    borderCurve: "continuous",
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
