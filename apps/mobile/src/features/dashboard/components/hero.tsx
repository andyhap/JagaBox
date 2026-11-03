import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { useColors } from "@/lib/colors";

import { demoDevice } from "../demo-data";

// Leads with the connection state: no data must never read as safe or normal.
export function Hero({
  onOpenDevice,
  onUnlock,
}: {
  onOpenDevice: () => void;
  onUnlock: () => void;
}) {
  const colors = useColors();

  return (
    <View style={styles.hero}>
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${demoDevice.name}, ${demoDevice.kind}. Show device details`}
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
            {demoDevice.name}
          </Text>
          <Icon name="chevronDown" color={colors.heroText} size={20} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          onPress={() => router.navigate("/settings")}
          style={({ pressed }) => [
            styles.avatar,
            { backgroundColor: colors.heroSurface, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.avatarText, { color: colors.heroText }]}>
            {demoDevice.ownerInitial}
          </Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Device ${demoDevice.status}. Last sync: never. Demo data, no live device. Show device details`}
        onPress={onOpenDevice}
        style={({ pressed }) => [
          styles.status,
          { opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <View style={[styles.ring, { backgroundColor: colors.heroSurface }]}>
          <Icon name="offline" color={colors.heroText} size={38} />
        </View>
        <Text style={[styles.statusTitle, { color: colors.heroText }]}>
          {demoDevice.status}
        </Text>
        <Text style={[styles.statusMeta, { color: colors.heroMuted }]}>
          Last sync: —
        </Text>
        <View style={[styles.pill, { backgroundColor: colors.heroSurface }]}>
          <Text style={[styles.pillText, { color: colors.heroText }]}>
            Demo data · No live device
          </Text>
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Unlock safe"
        accessibilityHint="Sends a verification code before unlocking"
        onPress={onUnlock}
        style={({ pressed }) => [
          styles.unlock,
          { backgroundColor: colors.heroText, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Icon name="lockOpen" color={colors.hero} size={20} weight="semibold" />
        <Text style={[styles.unlockLabel, { color: colors.hero }]}>
          Unlock safe
        </Text>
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
  unlock: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 54,
    marginTop: 24,
    borderRadius: 16,
    borderCurve: "continuous",
  },
  unlockLabel: {
    fontSize: 17,
    fontWeight: "600",
  },
});
