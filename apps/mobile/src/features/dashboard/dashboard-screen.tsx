import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconTile } from "@/components/icon";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";

import { UnlockSheet } from "../unlock/unlock-sheet";
import { ActivityList } from "./components/activity-list";
import { DeviceMapSheet } from "./components/device-map-sheet";
import { DeviceSheet } from "./components/device-sheet";
import { EventSheet } from "./components/event-sheet";
import { Hero } from "./components/hero";
import { InventorySheet } from "./components/inventory-sheet";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { SensorStrip } from "./components/sensor-strip";
import {
  demoEvents,
  demoInventory,
  demoMetrics,
  type DemoEvent,
} from "./demo-data";

type DeviceSheetName = "device" | "map" | "inventory" | "unlock";

export function DashboardScreen() {
  const colors = useColors();
  const t = useT();
  const { top } = useSafeAreaInsets();
  // Tabs render eagerly, so only claim the status bar while this tab is showing.
  const focused = useIsFocused();
  // Only the Master may open the safe from the app (docs/system-design/data-flow.md, section 2.3).
  const canUnlock = useCurrentUser()?.role === "master";
  const [openSheet, setOpenSheet] = useState<DeviceSheetName | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<DemoEvent | null>(null);

  // A new key restarts the unlock flow from its first step on every open.
  const [unlockKey, setUnlockKey] = useState(0);

  function closeSheet() {
    setOpenSheet(null);
  }

  function openUnlock() {
    setUnlockKey((key) => key + 1);
    setOpenSheet("unlock");
  }

  return (
    // The tab bar sits below the screen, so only the top inset is applied here.
    <View
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.hero, paddingTop: top }]}
    >
      <StatusBar style={focused ? "light" : "auto"} />
      {/* Keeps the canvas color behind the content when iOS bounces past the end. */}
      <View style={[styles.bounceFill, { backgroundColor: colors.canvas }]} />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
      >
        <Hero
          onOpenDevice={() => setOpenSheet("device")}
          onUnlock={canUnlock ? openUnlock : undefined}
        />

        <View style={[styles.content, { backgroundColor: colors.canvas }]}>
          <View style={styles.inner}>
            <Section
              title={t("dash.sensors")}
              action={{
                label: t("dash.monitoring"),
                accessibilityLabel: t("dash.openMonitoring"),
                onPress: () => router.navigate("/monitoring"),
              }}
            >
              <SensorStrip metrics={demoMetrics} />
            </Section>

            <Section
              title={t("dash.recent")}
              action={{
                label: t("dash.seeAll"),
                accessibilityLabel: t("dash.seeAllA11y"),
                onPress: () => router.navigate("/alerts-events"),
              }}
            >
              <View style={styles.inset}>
                <ActivityList events={demoEvents} onSelect={setSelectedEvent} />
              </View>
            </Section>

            <Section title={t("dash.device")}>
              <View style={styles.inset}>
                <ListGroup>
                  <ListRow
                    first
                    leading={<IconTile name="map" tone="info" />}
                    title={t("dash.deviceMap")}
                    subtitle={t("dash.deviceMapSub")}
                    onPress={() => setOpenSheet("map")}
                  />
                  <ListRow
                    leading={<IconTile name="components" tone="brand" />}
                    title={t("dash.components")}
                    value={String(demoInventory.length)}
                    accessibilityLabel={t("dash.componentsA11y", { n: demoInventory.length })}
                    onPress={() => setOpenSheet("inventory")}
                  />
                  <ListRow
                    leading={<IconTile name="camera" tone="neutral" />}
                    title={t("dash.camera")}
                    subtitle={t("dash.cameraSub")}
                    accessibilityLabel={t("dash.cameraA11y")}
                    onPress={() => router.navigate("/camera-evidence")}
                  />
                </ListGroup>
              </View>
            </Section>
          </View>
        </View>
      </ScrollView>

      <UnlockSheet
        key={unlockKey}
        visible={openSheet === "unlock"}
        onClose={closeSheet}
      />
      <DeviceSheet visible={openSheet === "device"} onClose={closeSheet} />
      <DeviceMapSheet visible={openSheet === "map"} onClose={closeSheet} />
      <InventorySheet
        visible={openSheet === "inventory"}
        items={demoInventory}
        onClose={closeSheet}
      />
      <EventSheet
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  bounceFill: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    height: "50%",
  },
  scroll: {
    flexGrow: 1,
  },
  content: {
    flexGrow: 1,
    paddingTop: 20,
    paddingBottom: 24,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  inner: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 720,
    gap: 22,
  },
  inset: {
    paddingHorizontal: 16,
  },
});
