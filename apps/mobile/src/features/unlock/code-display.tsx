import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";

// Read-only: the code is typed on the safe, not on the phone.
export function CodeDisplay({ code }: { code: string }) {
  const colors = useColors();

  return (
    <View
      accessible
      accessibilityLabel={`Your code is ${code.split("").join(" ")}`}
      style={styles.row}
    >
      {code.split("").map((digit, index) => (
        <View
          key={index}
          aria-hidden
          style={[
            styles.box,
            index === 2 && styles.gap,
            { backgroundColor: colors.surface, boxShadow: colors.shadowSoft },
          ]}
        >
          <Text style={[styles.digit, { color: colors.text }]}>{digit}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 6,
  },
  box: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: 68,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  // Splits the code into 3 + 3 so it is easier to read and type.
  gap: {
    marginRight: 10,
  },
  digit: {
    fontSize: 32,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
