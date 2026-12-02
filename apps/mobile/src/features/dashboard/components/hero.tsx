import { router, type Href } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { nameInitial } from "@/features/settings/forms";
import { useColors } from "@/lib/colors";
import { deviceStatus, type DeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";
import { liveState, type Overview } from "@/lib/smartsafe";
import { wibParts } from "@/lib/dates";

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
  const { name, label, lastSeen, icon } = deviceStatus(connection, "esp32", t);
  // What the readings below are worth: live, stale, or the last ones kept while Offline.
  const state = liveState(overview);
  const readingAt = overview?.telemetry ? wibParts(overview.telemetry.received_at).time : null;
  const pill = !overview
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
        accessibilityLabel={t("hero.statusA11y", { status: label, time: lastSeen })}
        onPress={onOpenDevice}
        style={({ pressed }) => [
          styles.status,
          { opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <View style={[styles.ring, { backgroundColor: colors.heroSurface }]}>
          <Icon name={icon} color={colors.heroText} size={38} />
        </View>
        <Text style={[styles.statusTitle, { color: colors.heroText }]}>
          {label}
        </Text>
        <Text style={[styles.statusMeta, { color: colors.heroMuted }]}>
          {t("hero.lastSync", { time: lastSeen })}
        </Text>
        <View style={[styles.pill, { backgroundColor: colors.heroSurface }]}>
          <Text style={[styles.pillText, { color: colors.heroText }]}>
            {pill}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 28,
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
  ring: {
    alignItems: "center",
    justifyContent: "center",
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  statusTitle: {
    marginTop: 14,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  statusMeta: {
    marginTop: 2,
    fontSize: 14,
  },
  pill: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
