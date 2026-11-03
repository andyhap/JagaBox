import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

import { useColors } from "@/lib/colors";

import type { DemoEvent } from "../demo-data";
import { toneLabel } from "./activity-list";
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

  return (
    <BottomSheet
      visible={event !== null}
      title={event?.title ?? ""}
      onClose={onClose}
    >
      {event && (
        <>
          <ListGroup>
            <DetailRow first label="Severity" value={toneLabel[event.tone]} />
            <DetailRow label="Source" value={event.source} />
            <DetailRow label="Time" value={event.time} />
          </ListGroup>
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            Illustrative event. It did not come from a device.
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
              Open Alerts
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
