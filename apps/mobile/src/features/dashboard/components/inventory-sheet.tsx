import { StyleSheet, Text } from "react-native";

import { IconTile } from "@/components/icon";
import { useColors } from "@/lib/colors";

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

  return (
    <BottomSheet visible={visible} title="Components" onClose={onClose}>
      <ListGroup>
        {items.map((item, index) => (
          <ListRow
            key={item.id}
            first={index === 0}
            showChevron={false}
            title={item.name}
            subtitle={`${item.description} · ${item.status}`}
            leading={<IconTile name={item.icon} tone="brand" />}
          />
        ))}
      </ListGroup>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        Example status, not verified telemetry.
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
