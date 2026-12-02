import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { useColors } from "@/lib/colors";
import { deviceStatus, useDeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

import type { IconName } from "@/components/icon";
import { errorMessage } from "@/lib/api/client";
import { wibParts } from "@/lib/dates";
import { fetchOverview, fetchTrend, readingsAreOld, useLivePoll } from "@/lib/smartsafe";

import { StateBadge } from "./components/state-badge";
import { TrendCard } from "./components/trend-card";
import { trendsFrom, type SensorState } from "./trend";

// Telemetry arrives every 60 s, so the trend reloads once a minute.
const TREND_POLL_MS = 60_000;

type Row = { id: string; icon: IconName; name: string; detail: string };

const boards = [
  { kind: "esp32", icon: "components", name: "mon.board.controller" },
  { kind: "esp32_cam", icon: "camera", name: "ESP32-CAM" },
] as const;

// Live readings from the API (JB-022). The lock row replaces the MPU6050 row: shocks arrive
// only as alarm events. Old values (Stale, Offline) say so in their state badge.
export function MonitoringScreen() {
  const colors = useColors();
  const t = useT();
  const { top } = useSafeAreaInsets();
  const connection = useDeviceConnection();
  const controller = deviceStatus(connection, "esp32", t);
  const { data: overview, error } = useLivePoll(fetchOverview, "overview");
  const { data: trend } = useLivePoll(fetchTrend, "trend", TREND_POLL_MS);
  const telemetry = overview?.telemetry ?? null;
  const old = readingsAreOld(overview);
  const readingState = (value: string | null): SensorState =>
    !telemetry || value === null ? "unknown" : old ? "stale" : "normal";
  const sht = (value: number | null | undefined, digits: number) =>
    value === null || value === undefined ? null : value.toFixed(digits);
  const readings: (Row & { value: string | null; unit?: string })[] = [
    { id: "temperature", icon: "temperature", name: "mon.reading.temperature", detail: "mon.reading.temperatureDetail", value: sht(telemetry?.temperature_c, 1), unit: "°C" },
    { id: "humidity", icon: "humidity", name: "mon.reading.humidity", detail: "mon.reading.humidityDetail", value: sht(telemetry?.humidity_pct, 0), unit: "%" },
    { id: "door", icon: "door", name: "sensor.reedSwitch", detail: "mon.reading.doorDetail", value: telemetry ? t(telemetry.door === "open" ? "metric.open" : "metric.closed") : null },
    { id: "lock", icon: "lock", name: "mon.reading.lock", detail: "mon.reading.lockDetail", value: telemetry ? t(telemetry.lock === "locked" ? "metric.locked" : "metric.unlocked") : null },
  ];
  const notReported = t("inv.notReported");
  const actuators: (Row & { status: string })[] = [
    { id: "solenoid", icon: "lock", name: "mon.actuator.solenoid", detail: "mon.actuator.solenoidDetail", status: telemetry ? t(telemetry.lock === "locked" ? "metric.locked" : "metric.unlocked") : t("state.noData") },
    { id: "buzzer", icon: "speaker", name: "Buzzer", detail: "mon.actuator.buzzerDetail", status: notReported },
    { id: "led", icon: "lightbulb", name: "mon.actuator.led", detail: "mon.actuator.ledDetail", status: notReported },
    { id: "tft", icon: "display", name: "mon.actuator.tft", detail: "mon.actuator.tftDetail", status: notReported },
  ];

  return (
    // The tab bar sits below the screen, so only the top inset is applied here.
    <View
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.canvas, paddingTop: top }]}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.inner}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {t("tab.monitoring")}
          </Text>

          <View style={styles.inset}>
            <ListGroup>
              <ListRow
                first
                showChevron={false}
                leading={<IconTile name={controller.icon} tone="neutral" />}
                title={`SmartSafe · ${controller.label}`}
                subtitle={
                  telemetry
                    ? t(old ? "mon.deviceSubOld" : "mon.deviceSub", {
                        time: controller.lastSeen,
                        reading: wibParts(telemetry.received_at).time,
                      })
                    : t("mon.deviceSubNone", { time: controller.lastSeen })
                }
              />
            </ListGroup>
          </View>

          <Section title={t("mon.trends")}>
            <View style={styles.inset}>
              {trend ? (
                <TrendCard trends={trendsFrom(trend)} />
              ) : (
                <Text style={[styles.loading, { color: colors.textSecondary }]}>
                  {error ? errorMessage(error) : t("common.loading")}
                </Text>
              )}
            </View>
          </Section>

          <Section title={t("mon.readings")}>
            <View style={styles.inset}>
              <ListGroup>
                {readings.map((reading, i) => (
                  <ListRow
                    key={reading.id}
                    first={i === 0}
                    showChevron={false}
                    leading={<IconTile name={reading.icon} tone="brand" />}
                    title={t.text(reading.name)}
                    subtitle={t.text(reading.detail)}
                    trailing={
                      <View style={styles.trailing}>
                        <Text style={[styles.value, { color: colors.text }]}>
                          {reading.value ?? "—"}
                          {reading.value !== null && reading.unit ? ` ${reading.unit}` : ""}
                        </Text>
                        <StateBadge state={readingState(reading.value)} />
                      </View>
                    }
                  />
                ))}
                <GroupNote text={t("mon.readingsNote")} />
              </ListGroup>
            </View>
          </Section>

          <Section title={t("mon.health")}>
            <View style={styles.inset}>
              <ListGroup>
                {boards.map(({ kind, icon, name }, i) => {
                  const { state, lastSeen } = deviceStatus(connection, kind, t);
                  return (
                    <ListRow
                      key={kind}
                      first={i === 0}
                      showChevron={false}
                      leading={<IconTile name={icon} tone="info" />}
                      title={t.text(name)}
                      subtitle={t("mon.lastSeen", { time: lastSeen })}
                      trailing={<StateBadge state={state} />}
                    />
                  );
                })}
                <GroupNote text={t("mon.healthNote")} />
              </ListGroup>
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
    paddingBottom: 24,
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
  trailing: {
    alignItems: "flex-end",
    gap: 4,
  },
  value: {
    fontSize: 15,
    fontWeight: "600",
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
