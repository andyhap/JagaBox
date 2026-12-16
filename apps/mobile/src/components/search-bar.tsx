import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { Icon } from "@/components/icon";
import { TextInput } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

export function SearchBar({
  value,
  placeholder,
  onChangeText,
  style,
}: {
  value: string;
  // Also the field's accessible name, so it says what can be searched.
  placeholder: string;
  onChangeText: (value: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface }, style]}>
      <Icon name="search" color={colors.neutral} size={18} />
      <TextInput
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        maxLength={100}
        style={[styles.input, { color: colors.text }]}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.clearSearch")}
          hitSlop={8}
          onPress={() => onChangeText("")}
          style={({ pressed }) => [styles.clear, { opacity: pressed ? 0.6 : 1 }]}
        >
          <View style={[styles.clearDisc, { backgroundColor: colors.neutral }]}>
            <Icon name="close" color={colors.surface} size={11} weight="bold" />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingLeft: 12,
    borderRadius: 12,
    borderCurve: "continuous",
  },
  input: {
    flex: 1,
    minHeight: 44,
    fontSize: 16,
  },
  clear: {
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 44,
  },
  clearDisc: {
    alignItems: "center",
    justifyContent: "center",
    width: 18,
    height: 18,
    borderRadius: 9,
  },
});
