import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { useColors } from "@/lib/colors";
import { deviceStatus, useDeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

import { StateBadge } from "./components/state-badge";
import { TrendCard } from "./components/trend-card";
import {
  demoActuators,
  demoReadings,
  demoTrends,
} from "./demo-data";

const boards = [
  { kind: "esp32", icon: "components", name: "mon.board.controller" },
  { kind: "esp32_cam", icon: "camera", name: "ESP32-CAM" },
] as const;

// Only the device status is live. The rest is sample data from the design reference, and
// the page leads with that fact, so no value can be read as a live device reading.
export function MonitoringScreen() {
  const colors = useColors();
  const t = useT();
  const { top } = useSafeAreaInsets();
  const connection = useDeviceConnection();
  const controller = deviceStatus(connection, "esp32", t);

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
                subtitle={t("mon.deviceSub", { time: controller.lastSeen })}
              />
            </ListGroup>
          </View>

          <Section title={t("mon.trends")}>
            <View style={styles.inset}>
              <TrendCard trends={demoTrends} />
            </View>
          </Section>

          <Section title={t("mon.readings")}>
            <View style={styles.inset}>
              <ListGroup>
                {demoReadings.map((reading, i) => (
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
                          {t.text(reading.value)}
                          {reading.unit && ` ${reading.unit}`}
                        </Text>
                        <StateBadge state={reading.state} />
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
                {demoActuators.map((actuator, i) => (
                  <ListRow
                    key={actuator.id}
                    first={i === 0}
                    showChevron={false}
                    leading={<IconTile name={actuator.icon} tone="neutral" />}
                    title={t.text(actuator.name)}
                    subtitle={t.text(actuator.detail)}
                    value={t.text(actuator.status)}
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
  note: {
    marginHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    fontSize: 13,
    lineHeight: 18,
  },
});
