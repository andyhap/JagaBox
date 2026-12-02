import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { useT } from "@/lib/i18n";

// The sheet for the filters that do not fit the chip row. Picks apply at once, so the
// main button only closes it, and its label counts the results as they change. Both
// actions stay pinned at the bottom, however long the groups get.
export function FilterSheetFrame({
  visible,
  resultLabel,
  canReset,
  onReset,
  onClose,
  children,
}: {
  visible: boolean;
  // Such as "Show 5 events".
  resultLabel: string;
  canReset: boolean;
  onReset: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();

  return (
    <BottomSheet
      visible={visible}
      title={t("common.filtersTitle")}
      onClose={onClose}
      footer={
        <View style={styles.actions}>
          <View style={styles.reset}>
            <Button
              variant="secondary"
              label={t("common.reset")}
              disabled={!canReset}
              onPress={onReset}
            />
          </View>
          <View style={styles.show}>
            <Button label={resultLabel} onPress={onClose} />
          </View>
        </View>
      }
    >
      <View style={styles.groups}>{children}</View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  groups: {
    gap: 22,
    paddingTop: 4,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  reset: {
    flex: 2,
  },
  show: {
    flex: 3,
  },
});
