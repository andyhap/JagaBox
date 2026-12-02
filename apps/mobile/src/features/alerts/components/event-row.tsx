import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { IconTile } from "@/components/icon";
import { useColors } from "@/lib/colors";
import { wibParts } from "@/lib/dates";
import { useT } from "@/lib/i18n";

import { typeIcon, type DemoLogEvent } from "../demo-data";
import { severityKey } from "../format";

// The tile shows what happened (glyph) and how serious it is (color); the severity is
// also written out, so it never depends on color alone. Titles get two lines, since
// most of them do not fit on one beside the time.
export function EventRow({
  event,
  first,
  onPress,
}: {
  event: DemoLogEvent;
  first: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const { time } = wibParts(event.occurredAt);
  const severity = t(severityKey[event.severity]);
  const title = t.text(event.title);
  const source = t.text(event.source);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("alerts.rowA11y", { severity, title, source, time })}
      android_ripple={{ color: colors.softStrong }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && Platform.OS === "ios" && { backgroundColor: colors.soft },
      ]}
    >
      <View style={styles.leading}>
        <IconTile name={typeIcon[event.type]} tone={event.severity} />
      </View>
      <View
        style={[
          styles.body,
          !first && {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.softStrong,
          },
        ]}
      >
        <View style={styles.top}>
          <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>
            {title}
          </Text>
          <Text style={[styles.time, { color: colors.textSecondary }]}>{time}</Text>
        </View>
        <Text numberOfLines={1} style={[styles.meta, { color: colors.textSecondary }]}>
          <Text style={[styles.severity, { color: colors.text }]}>{severity}</Text>
          {` · ${source}`}
          {event.hasEvidence ? ` · ${t("alerts.photo")}` : ""}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    paddingLeft: 14,
  },
  leading: {
    paddingTop: 12,
  },
  body: {
    flex: 1,
    gap: 3,
    paddingVertical: 12,
    paddingRight: 14,
  },
  top: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    lineHeight: 20,
  },
  time: {
    fontSize: 13,
    lineHeight: 20,
    fontVariant: ["tabular-nums"],
  },
  meta: {
    fontSize: 13,
  },
  severity: {
    fontWeight: "600",
  },
});
