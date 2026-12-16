import { router, type Href } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { nameInitial } from "@/features/settings/forms";
import { useColors } from "@/lib/colors";
import { connectionStage, deviceStatus, type DeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";
import { liveState, type Overview } from "@/lib/smartsafe";
import { wibParts } from "@/lib/dates";

import { StatusEmblem } from "./status-emblem";

// Leads with the connection state: no data must never read as safe or normal.
export function Hero({
  connection,
  overview,
  onOpenDevice,
}: {
  connection: DeviceConnection | null;
  overview: Overview | null;
  onOpenDevice: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const user = useCurrentUser();
  const { name, lastSeen } = deviceStatus(connection, "esp32", t);
  const { stage, label, count, missing, heartbeat } = connectionStage(connection, t);
  // What the readings below are worth: live, stale, or the last ones kept while Offline.
  const state = liveState(overview);
  const readingAt = overview?.telemetry ? wibParts(overview.telemetry.received_at).time : null;
  const readings = !overview
    ? t("hero.loading")
    : !readingAt
      ? t("hero.noReadings")
      : state === "online"
        ? t("hero.readings", { time: readingAt })
        : state === "stale"
          ? t("hero.stale", { time: readingAt })
          : t("hero.offline", { time: readingAt });

  return (
    <View style={styles.hero}>
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("hero.deviceA11y", { name })}
          hitSlop={8}
          onPress={onOpenDevice}
          style={({ pressed }) => [
            styles.device,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[styles.deviceName, { color: colors.heroText }]}
          >
            {name}
          </Text>
          <Icon name="chevronDown" color={colors.heroText} size={20} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("hero.settingsA11y")}
          // The generated route types list the Settings list as "/settings/index",
          // although "/settings" opens it, so the type is asserted here.
          onPress={() => router.navigate("/settings" as Href)}
          style={({ pressed }) => [
            styles.avatar,
            { backgroundColor: colors.heroSurface, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.avatarText, { color: colors.heroText }]}>
            {nameInitial(user?.name ?? "")}
          </Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("hero.statusA11y", {
          status: label,
          time: lastSeen,
          details: [count, missing, readings].filter(Boolean).join(". "),
        })}
        onPress={onOpenDevice}
        style={({ pressed }) => [
          styles.status,
          { opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <StatusEmblem stage={stage} heartbeat={heartbeat} />
        <Text style={[styles.statusTitle, { color: colors.heroText }]}>
          {label}
        </Text>
        {count && <Text style={[styles.count, { color: colors.heroText }]}>{count}</Text>}
        {missing && (
          <Text style={[styles.statusMeta, { color: colors.heroMuted }]}>{missing}</Text>
        )}
        <Text style={[styles.statusMeta, { color: colors.heroMuted }]}>
          {t("hero.lastSync", { time: lastSeen })}
        </Text>
        <Text style={[styles.readings, { color: colors.heroMuted }]}>{readings}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  device: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 44,
  },
  deviceName: {
    flexShrink: 1,
    fontSize: 18,
    fontWeight: "700",
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarText: {
    fontSize: 17,
    fontWeight: "600",
  },
  status: {
    alignItems: "center",
    marginTop: 12,
  },
  statusTitle: {
    marginTop: 14,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: -0.3,
    textAlign: "center",
  },
  statusMeta: {
    marginTop: 2,
    fontSize: 14,
    textAlign: "center",
  },
  count: {
    marginTop: 2,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  readings: {
    marginTop: 12,
    fontSize: 13,
    textAlign: "center",
  },
});
