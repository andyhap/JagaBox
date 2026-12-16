import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { shortMonth, wibParts } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import { eventTitle, evidenceRef, oldSafeLabel, reasonKey, type EvidenceItem } from "@/lib/smartsafe";

import { EvidencePhoto } from "./evidence-photo";

export function EvidenceCard({ item, onPress }: { item: EvidenceItem; onPress: () => void }) {
  const colors = useColors();
  const t = useT();
  const parts = wibParts(item.captured_at ?? item.received_at);
  const when = `${parts.day} ${shortMonth(t, parts.month)} · ${parts.time}`;
  const title = t(reasonKey[item.reason]);
  const id = evidenceRef(item.ref);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("camera.cardA11y", { title, id, time: when })}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, opacity: pressed ? 0.75 : 1 }]}
    >
      <View>
        <EvidencePhoto item={item} height={112} />
      </View>
      <View style={styles.text}>
        <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={[styles.meta, { color: colors.textSecondary }]}>
          {item.event ? eventTitle(item.event.code, t) : t("camera.noneLinked")}
        </Text>
        <Text style={[styles.meta, styles.time, { color: colors.textSecondary }]}>
          {id} · {when}
        </Text>
        {item.smart_safe.deregistered && (
          <Text numberOfLines={1} style={[styles.meta, { color: colors.textSecondary }]}>
            {oldSafeLabel(item.smart_safe, t)}
          </Text>
        )}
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
