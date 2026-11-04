import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import type { DemoEvent } from "../demo-data";
import { toneKey } from "./activity-list";
import { BottomSheet } from "@/components/bottom-sheet";
import { DetailRow } from "@/components/detail-row";
import { ListGroup } from "@/components/list-group";

export function EventSheet({
  event,
  onClose,
}: {
  event: DemoEvent | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <BottomSheet
      visible={event !== null}
      title={event ? t.text(event.title) : ""}
      onClose={onClose}
    >
      {event && (
        <>
          <ListGroup>
            <DetailRow first label={t("sheet.severity")} value={t(toneKey[event.tone])} />
            <DetailRow label={t("sheet.source")} value={t.text(event.source)} />
            <DetailRow label={t("sheet.time")} value={t.text(event.time)} />
          </ListGroup>
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {t("sheet.illustrativeEvent")}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onClose();
              router.navigate("/alerts-events");
            }}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.brandFill,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.buttonLabel, { color: colors.onBrand }]}>
              {t("sheet.openAlerts")}
            </Text>
          </Pressable>
        </>
      )}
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
  button: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
    marginTop: 16,
    borderRadius: 14,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
});
