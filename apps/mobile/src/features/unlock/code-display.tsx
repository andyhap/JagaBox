import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// Read-only: the code is typed on the safe, not on the phone.
export function CodeDisplay({ code }: { code: string }) {
  const colors = useColors();
  const t = useT();

  return (
    <View
      accessible
      accessibilityLabel={t("unlock.codeIs", { code: code.split("").join(" ") })}
      style={styles.row}
    >
      {code.split("").map((digit, index) => (
        <View
          key={index}
          aria-hidden
          style={[
            styles.box,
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
    gap: 10,
  },
  box: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: 68,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  digit: {
    fontSize: 32,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
