import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";

// A flag in a rounded tile, the size of the icon tiles beside it in Settings. The flag
// is an emoji, so it is drawn by the phone and needs no image files.
export function LanguageFlag({ flag, size = 32 }: { flag: string; size?: number }) {
  const colors = useColors();

  return (
    <View
      aria-hidden
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.28,
          backgroundColor: colors.soft,
        },
      ]}
    >
      {/* React Native's own Text: the glyph is sized to fit the tile, like an icon, so the
          text size chosen in Settings does not apply. */}
      <Text style={{ fontSize: size * 0.62 }}>{flag}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    borderCurve: "continuous",
  },
});
