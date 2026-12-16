import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconTile } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useDeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

import { ActivityList } from "./components/activity-list";
import { DeviceMapSheet } from "./components/device-map-sheet";
import { DeviceSheet } from "./components/device-sheet";
import { EventSheet } from "./components/event-sheet";
import { Hero } from "./components/hero";
import { InventorySheet } from "./components/inventory-sheet";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { SkeletonRows } from "@/components/skeleton";
import { SensorStrip } from "./components/sensor-strip";
import { inventoryItems } from "./live-data";
import { fetchOverview, useLivePoll, type DeviceEventItem } from "@/lib/smartsafe";
import { errorMessage } from "@/lib/api/client";
import { useTabBarInset, useTabBarScroll } from "@/lib/tab-bar-inset";

type DeviceSheetName = "device" | "map" | "inventory";

export function DashboardScreen() {
  const colors = useColors();
  const tabBarInset = useTabBarInset();
  const onTabScroll = useTabBarScroll();
  const t = useT();
  const { top } = useSafeAreaInsets();
  // Tabs render eagerly, so only claim the status bar while this tab is showing.
  const focused = useIsFocused();
  const connection = useDeviceConnection();
  const { data: overview, error } = useLivePoll(fetchOverview, "overview");
  const inventory = inventoryItems(overview, t);
  const events = overview?.recent_events ?? [];
  const [openSheet, setOpenSheet] = useState<DeviceSheetName | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<DeviceEventItem | null>(null);

  function closeSheet() {
    setOpenSheet(null);
  }

  return (
    // The tab bar floats over the bottom, so the content is padded by it instead.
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
        showsVerticalScrollIndicator={false}
        onScroll={onTabScroll}
        scrollEventThrottle={16}
      >
        <Hero connection={connection} overview={overview} onOpenDevice={() => setOpenSheet("device")} />

        <View
          style={[
            styles.content,
            { backgroundColor: colors.canvas, paddingBottom: tabBarInset + 24 },
          ]}
        >
          <View style={styles.inner}>
            {error ? (
              <Text style={[styles.error, { color: colors.textSecondary }]}>
                {overview ? t("live.error") : errorMessage(error)}
              </Text>
            ) : null}
            <Section
              title={t("dash.sensors")}
              action={{
                label: t("dash.monitoring"),
                accessibilityLabel: t("dash.openMonitoring"),
                onPress: () => router.navigate("/monitoring"),
              }}
            >
              <SensorStrip overview={overview} />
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
                {!overview && !error ? (
                  <SkeletonRows count={3} />
                ) : overview && events.length === 0 ? (
                  <ListGroup>
                    <ListRow
                      first
                      showChevron={false}
                      leading={<IconTile name="info" tone="neutral" />}
                      title={t("dash.noEvents")}
                    />
                  </ListGroup>
                ) : (
                  <ActivityList events={events} onSelect={setSelectedEvent} />
                )}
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
                    value={String(inventory.length)}
                    accessibilityLabel={t("dash.componentsA11y", { n: inventory.length })}
                    onPress={() => setOpenSheet("inventory")}
                  />
                  <ListRow
                    leading={<IconTile name="camera" tone="neutral" />}
                    title={t("dash.camera")}
                    subtitle={t("dash.cameraSub", { n: overview?.last_24h.photos ?? 0 })}
                    accessibilityLabel={t("dash.cameraA11y")}
                    onPress={() => router.navigate("/camera-evidence")}
                  />
                </ListGroup>
              </View>
            </Section>
          </View>
        </View>
      </ScrollView>

      <DeviceSheet
        visible={openSheet === "device"}
        connection={connection}
        onClose={closeSheet}
      />
      <DeviceMapSheet
        visible={openSheet === "map"}
        overview={overview}
        connection={connection}
        onClose={closeSheet}
      />
      <InventorySheet
        visible={openSheet === "inventory"}
        items={inventory}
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
  error: {
    paddingHorizontal: 16,
    fontSize: 13,
  },
});
