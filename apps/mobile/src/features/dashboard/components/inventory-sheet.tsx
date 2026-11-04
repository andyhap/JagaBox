import { StyleSheet, Text } from "react-native";

import { IconTile } from "@/components/icon";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import type { DemoInventoryItem } from "../demo-data";
import { BottomSheet } from "@/components/bottom-sheet";
import { ListGroup, ListRow } from "@/components/list-group";

export function InventorySheet({
  visible,
  items,
  onClose,
}: {
  visible: boolean;
  items: DemoInventoryItem[];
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
            title={t.text(item.name)}
            subtitle={`${t.text(item.description)} · ${t.text(item.status)}`}
            leading={<IconTile name={item.icon} tone="brand" />}
          />
        ))}
      </ListGroup>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        {t("sheet.exampleStatus")}
      </Text>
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
