import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { IconTile } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { formatWibDateTime } from "@/lib/dates";
import {
  boardName,
  deviceKinds,
  type DeviceConnection,
  type DeviceKind,
} from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

type KeyAction = "create" | "rotate" | "revoke";

// One card per board, so an action is never read as belonging to the other board.
export function DeviceKeyCards({
  provisioning,
  onAction,
}: {
  provisioning: DeviceConnection["provisioning"];
  onAction: (type: KeyAction, kind: DeviceKind) => void;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <View style={styles.cards}>
      {deviceKinds.map((kind) => {
        const board = provisioning?.find((item) => item.kind === kind);
        const hasKey = board?.key_configured ?? false;
        const name = boardName(kind, t);
        const action = (type: KeyAction) => ({
          label: t(`device.key.${type}`),
          accessibilityLabel: `${t(`device.key.${type}`)}, ${name}`,
          onPress: () => onAction(type, kind),
        });

        return (
          <View key={kind} style={[styles.card, { backgroundColor: colors.surface }]}>
            <View accessible style={styles.header}>
              <IconTile name={kind === "esp32" ? "components" : "camera"} size={40} />
              <View style={styles.text}>
                <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
                <View style={styles.status}>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: hasKey ? colors.tile.success : colors.neutral },
                    ]}
                  />
                  <Text style={[styles.statusText, { color: colors.text }]}>
                    {t(hasKey ? "device.key.configured" : "device.key.missing")}
                  </Text>
                </View>
                <Text style={[styles.detail, { color: colors.textSecondary }]}>
                  {hasKey
                    ? t("device.key.createdAt", {
                        time: board?.key_created_at
                          ? formatWibDateTime(t, board.key_created_at)
                          : "-",
                      })
                    : t("device.key.cannotConnect")}
                </Text>
              </View>
            </View>

            <View style={styles.actions}>
              {hasKey ? (
                <>
                  <View style={styles.action}>
                    <Button compact variant="secondary" {...action("rotate")} />
                  </View>
                  <View style={styles.action}>
                    <Button compact variant="destructiveSoft" {...action("revoke")} />
                  </View>
                </>
              ) : (
                <View style={styles.action}>
                  <Button compact {...action("create")} />
                </View>
              )}
            </View>
          </View>
        );
      })}
      <Text style={[styles.note, { color: colors.authMuted }]}>{t("device.key.note")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cards: {
    gap: 12,
  },
  card: {
    gap: 16,
    padding: 16,
    borderRadius: 16,
    borderCurve: "continuous",
  },
  header: {
    flexDirection: "row",
    gap: 12,
  },
  text: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "500",
  },
  detail: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
  },
  // Side by side, and stacked when a large font size leaves too little room.
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  action: {
    flexGrow: 1,
    flexBasis: 120,
  },
  note: {
    paddingHorizontal: 16,
    fontSize: 13,
    lineHeight: 18,
  },
});
