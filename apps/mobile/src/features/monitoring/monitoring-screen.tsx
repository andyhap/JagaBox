import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { Skeleton } from "@/components/skeleton";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { deviceStatus, useDeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

import type { IconName } from "@/components/icon";
import { errorMessage } from "@/lib/api/client";
import { wibParts } from "@/lib/dates";
import { fetchOverview, fetchTrend, readingsAreOld, useLivePoll } from "@/lib/smartsafe";
import { useTabBarInset, useTabBarScroll } from "@/lib/tab-bar-inset";

import { ReadingGrid, type Reading } from "./components/reading-grid";
import { StatusHero } from "./components/status-hero";
import { TrendCard } from "./components/trend-card";
import { trendsFrom, type SensorState } from "./trend";

// Telemetry arrives every 60 s, so the trend reloads once a minute.
const TREND_POLL_MS = 60_000;

type Row = { id: string; icon: IconName; name: string; detail: string };

const boards = [
  { kind: "esp32", icon: "components", name: "mon.board.controller" },
  { kind: "esp32_cam", icon: "camera", name: "ESP32-CAM" },
] as const;

// Live readings from the API. The lock row replaces the MPU6050 row: shocks arrive
// only as alarm events. Old values (Stale, Offline) say so in their state badge.
export function MonitoringScreen() {
  const colors = useColors();
  const tabBarInset = useTabBarInset();
  const onTabScroll = useTabBarScroll();
  const t = useT();
  const { top } = useSafeAreaInsets();
  const params = useLocalSearchParams<{ metric?: string; at?: string }>();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [readingsY, setReadingsY] = useState<number | null>(null);
  const highlight = params.metric ? { id: params.metric, key: params.at ?? params.metric } : null;
  const highlightKey = highlight?.key;

  // Coming from a dashboard tile: bring the readings into view so the blink is seen.
  useEffect(() => {
    if (highlightKey && readingsY !== null) {
      scrollRef.current?.scrollTo({ y: Math.max(0, readingsY - 12), animated: true });
    }
  }, [highlightKey, readingsY]);

  const connection = useDeviceConnection();
  const controller = deviceStatus(connection, "esp32", t);
  const { data: overview } = useLivePoll(fetchOverview, "overview");
  const { data: trend, error: trendError } = useLivePoll(fetchTrend, "trend", TREND_POLL_MS);
  const telemetry = overview?.telemetry ?? null;
  const old = readingsAreOld(overview);
  // One telemetry message carries all four readings, so they share one state.
  const readingState: SensorState = !telemetry ? "unknown" : old ? "stale" : "normal";
  const sht = (value: number | null | undefined, digits: number) =>
    value === null || value === undefined ? null : value.toFixed(digits);
  const trends = trend ? trendsFrom(trend) : null;
  const readings: (Row & Pick<Reading, "value" | "unit" | "alert">)[] = [
    { id: "temperature", icon: "temperature", name: "mon.reading.temperature", detail: "mon.reading.temperatureDetail", value: sht(telemetry?.temperature_c, 1), unit: "°C" },
    { id: "humidity", icon: "humidity", name: "mon.reading.humidity", detail: "mon.reading.humidityDetail", value: sht(telemetry?.humidity_pct, 0), unit: "%" },
    { id: "door", icon: "door", name: "sensor.reedSwitch", detail: "mon.reading.doorDetail", value: telemetry ? t(telemetry.door === "open" ? "metric.open" : "metric.closed") : null, alert: telemetry?.door === "open" },
    { id: "lock", icon: "lock", name: "mon.reading.lock", detail: "mon.reading.lockDetail", value: telemetry ? t(telemetry.lock === "locked" ? "metric.locked" : "metric.unlocked") : null, alert: !!telemetry && telemetry.lock !== "locked" },
  ];
  const notReported = t("inv.notReported");
  const actuators: (Row & { status: string })[] = [
    { id: "solenoid", icon: "lock", name: "mon.actuator.solenoid", detail: "mon.actuator.solenoidDetail", status: telemetry ? t(telemetry.lock === "locked" ? "metric.locked" : "metric.unlocked") : t("state.noData") },
    { id: "buzzer", icon: "speaker", name: "Buzzer", detail: "mon.actuator.buzzerDetail", status: notReported },
    { id: "led", icon: "lightbulb", name: "mon.actuator.led", detail: "mon.actuator.ledDetail", status: notReported },
    { id: "tft", icon: "display", name: "mon.actuator.tft", detail: "mon.actuator.tftDetail", status: notReported },
  ];

  return (
    // The tab bar floats over the bottom, so the content is padded by it instead.
    <View
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.canvas, paddingTop: top }]}
    >
      <ScrollView
        ref={scrollRef}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.scroll, { paddingBottom: tabBarInset + 24 }]}
        showsVerticalScrollIndicator={false}
        onScroll={onTabScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.inner}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {t("tab.monitoring")}
          </Text>

          <View style={styles.inset}>
            <StatusHero
              deviceName={controller.name}
              state={controller.state}
              stateLabel={controller.label}
              summary={
                telemetry
                  ? t(old ? "mon.deviceSubOld" : "mon.deviceSub", {
                      time: controller.lastSeen,
                      reading: wibParts(telemetry.received_at).time,
                    })
                  : t("mon.deviceSubNone", { time: controller.lastSeen })
              }
              boards={boards.map(({ kind, icon, name }) => {
                const { state, lastSeen } = deviceStatus(connection, kind, t);
                return { kind, icon, name: t.text(name), state, lastSeen };
              })}
              note={t("mon.healthNote")}
            />
          </View>

          <View onLayout={(event) => setReadingsY(event.nativeEvent.layout.y)}>
          <Section title={t("mon.readings")}>
            <View style={styles.inset}>
              <ReadingGrid
                highlight={highlight}
                readings={readings.map((reading) => ({
                  ...reading,
                  name: t.text(reading.name),
                  detail: t.text(reading.detail),
                }))}
                state={readingState}
                note={t("mon.readingsNote")}
                readingAt={telemetry ? wibParts(telemetry.received_at).time : null}
                trends={trends}
              />
            </View>
          </Section>
          </View>

          <Section title={t("mon.trends")}>
            <View style={styles.inset}>
              {trends ? (
                <TrendCard
                  trends={trends}
                  lastReadingAt={telemetry?.received_at ?? null}
                />
              ) : trendError ? (
                <Text style={[styles.loading, { color: colors.textSecondary }]}>
                  {errorMessage(trendError)}
                </Text>
              ) : (
                <View accessible accessibilityLabel={t("common.loading")}>
                  <Skeleton height={220} radius={16} />
                </View>
              )}
            </View>
          </Section>

          <Section title={t("mon.actuators")}>
            <View style={styles.inset}>
              <ListGroup>
                {actuators.map((actuator, i) => (
                  <ListRow
                    key={actuator.id}
                    first={i === 0}
                    showChevron={false}
                    leading={<IconTile name={actuator.icon} tone="neutral" />}
                    title={t.text(actuator.name)}
                    subtitle={t.text(actuator.detail)}
                    value={actuator.status}
                  />
                ))}
                <GroupNote text={t("mon.actuatorsNote")} />
              </ListGroup>
            </View>
          </Section>
        </View>
      </ScrollView>
    </View>
  );
}

// Sits inside the white group, where the secondary text keeps 4.5:1; on the canvas
// it would not.
function GroupNote({ text }: { text: string }) {
  const colors = useColors();

  return (
    <Text
      style={[
        styles.note,
        { color: colors.textSecondary, borderTopColor: colors.softStrong },
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  inner: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 720,
    gap: 22,
    paddingTop: 8,
  },
  title: {
    paddingHorizontal: 16,
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  inset: {
    paddingHorizontal: 16,
  },
  loading: {
    fontSize: 14,
    paddingVertical: 12,
  },
  note: {
    marginHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    fontSize: 13,
    lineHeight: 18,
  },
});
