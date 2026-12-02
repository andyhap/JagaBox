import { StyleSheet, Text } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import type { InventoryItem } from "../live-data";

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
      <ListGroup>
        {items.map((item, index) => (
          <ListRow
            key={item.id}
            first={index === 0}
            showChevron={false}
            title={t.text(item.label)}
            subtitle={`${t.text(item.description)} · ${item.status}`}
            leading={<IconTile name={item.icon} tone="brand" />}
          />
        ))}
      </ListGroup>
      <Text style={[styles.note, { color: colors.textSecondary }]}>{t("inv.note")}</Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: 10,
    marginHorizontal: 14,
    fontSize: 13,
    lineHeight: 18,
  },
});
