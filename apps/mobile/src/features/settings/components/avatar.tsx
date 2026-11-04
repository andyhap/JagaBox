import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";

import { nameInitial } from "../forms";

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const colors = useColors();

  return (
    <View
      aria-hidden
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.brandFill,
        },
      ]}
    >
      <Text
        style={[
          styles.initial,
          { color: colors.onBrand, fontSize: size * 0.42 },
        ]}
      >
        {nameInitial(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    justifyContent: "center",
  },
  initial: {
    fontWeight: "600",
  },
});
