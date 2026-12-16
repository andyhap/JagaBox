import { StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import type { InventoryGroup, InventoryItem } from "../live-data";

const groups = [
  { id: "telemetry", title: "inv.group.telemetry" },
  { id: "events", title: "inv.group.events" },
  { id: "local", title: "inv.group.local" },
] as const satisfies readonly { id: InventoryGroup; title: string }[];

export function InventorySheet({
  visible,
  items,
  onClose,
}: {
  visible: boolean;
  items: InventoryItem[];
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <BottomSheet visible={visible} title={t("dash.components")} onClose={onClose}>
      {groups.map((group) => (
        <View key={group.id} style={styles.group}>
          <Text
            accessibilityRole="header"
            style={[styles.heading, { color: colors.textSecondary }]}
          >
            {t(group.title)}
          </Text>
          <ListGroup>
            {items
              .filter((item) => item.group === group.id)
              .map((item, index) => (
                <ListRow
                  key={item.id}
                  first={index === 0}
                  showChevron={false}
                  title={t.text(item.label)}
                  // An event row says how it reports; the others say what the part is for.
                  subtitle={group.id === "events" ? item.status : t.text(item.description)}
                  value={group.id === "telemetry" ? item.status : undefined}
                  leading={
                    <IconTile name={item.icon} tone={group.id === "local" ? "neutral" : "brand"} />
                  }
                />
              ))}
          </ListGroup>
        </View>
      ))}
      <Text style={[styles.note, { color: colors.textSecondary }]}>{t("inv.note")}</Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  group: {
    marginBottom: 16,
  },
  heading: {
    marginBottom: 8,
    marginHorizontal: 14,
    fontSize: 13,
    fontWeight: "600",
  },
  note: {
    marginHorizontal: 14,
    fontSize: 13,
    lineHeight: 18,
  },
});
