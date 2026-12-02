import { Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";
import { shortMonth, wibParts } from "@/lib/dates";
import { useT } from "@/lib/i18n";

import type { DemoEvidence } from "../demo-data";
import { SampleFrame } from "./sample-frame";
import { StatusBadge } from "./status-badge";

export function EvidenceCard({
  item,
  onPress,
}: {
  item: DemoEvidence;
  onPress: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const parts = wibParts(item.capturedAt);
  const when = `${parts.day} ${shortMonth(t, parts.month)} · ${parts.time}`;
  const title = t.text(item.title);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("camera.cardA11y", {
        title,
        id: item.id,
        status: t(`camera.status.${item.status}`),
        time: when,
      })}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, opacity: pressed ? 0.75 : 1 },
      ]}
    >
      <View>
        <SampleFrame scene={item.scene} height={112} caption={t("camera.frameShort")} />
        <View style={styles.badge}>
          <StatusBadge status={item.status} />
        </View>
      </View>
      <View style={styles.text}>
        <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={[styles.meta, { color: colors.textSecondary }]}>
          {t.text(item.summary)}
        </Text>
        <Text style={[styles.meta, styles.time, { color: colors.textSecondary }]}>
          {item.id} · {when}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: 8,
    borderRadius: 16,
    borderCurve: "continuous",
  },
  badge: {
    position: "absolute",
    top: 14,
    right: 14,
  },
  text: {
    gap: 3,
    paddingHorizontal: 4,
    paddingTop: 10,
    paddingBottom: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
  },
  meta: {
    fontSize: 12,
  },
  time: {
    fontVariant: ["tabular-nums"],
  },
});
