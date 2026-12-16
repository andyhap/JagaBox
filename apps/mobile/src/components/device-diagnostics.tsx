import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

import { IconTile, type IconName } from "@/components/icon";
import { ListGroup } from "@/components/list-group";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { wibParts } from "@/lib/dates";
import { diagnosticChecks, type DeviceConnection } from "@/lib/device-connection";
import { useT, type MessageKey } from "@/lib/i18n";

type CheckState = ReturnType<typeof diagnosticChecks>[number]["state"];

const RING = 64;
const STROKE = 6;
// The space between two segments of the ring, along the circle.
const RING_GAP = 4;

const tone = { ok: "success", warning: "warning", noData: "neutral" } as const;

// What each check is about, so the list can be scanned without reading the names.
const checkIcon: Record<string, IconName> = {
  telemetry: "pulse",
  sensors: "temperature",
  clock: "clock",
  pin: "key",
  photo: "camera",
};

// The ring and the counts read best from good to missing.
const order: CheckState[] = ["ok", "warning", "noData"];

export function DeviceDiagnostics({ connection }: { connection: DeviceConnection }) {
  const colors = useColors();
  const t = useT();
  const checks = diagnosticChecks(connection, t);
  const count = (state: CheckState) => checks.filter((check) => check.state === state).length;
  const ok = count("ok");
  const warnings = count("warning");
  const missing = count("noData");

  const headline: MessageKey =
    warnings > 0
      ? "diag.attention"
      : ok === checks.length
        ? "diag.allOk"
        : ok === 0
          ? "diag.empty"
          : "diag.partial";
  // The ring shows the count; screen readers hear it in words.
  const summary = t("diag.count", { ok, total: checks.length });
  const updated = t("diag.updated", { time: wibParts(connection.loadedAt).timeWithSeconds });
  const fill = { ok: colors.tile.success, warning: colors.tile.warning, noData: colors.softStrong };
  const dot = { ok: colors.tile.success, warning: colors.tile.warning, noData: colors.neutral };
  const sorted = order.flatMap((state) => checks.filter((check) => check.state === state));

  return (
    <View style={styles.stack}>
      <View
        accessible
        accessibilityLabel={`${t(headline)}. ${summary}. ${updated}`}
        style={[styles.summary, { backgroundColor: colors.surface }]}
      >
        <View style={styles.summaryTop}>
          <Ring colors={sorted.map((check) => fill[check.state])}>
            <Text style={[styles.ringValue, { color: colors.text }]}>
              {ok}
              <Text style={[styles.ringTotal, { color: colors.textSecondary }]}>
                /{checks.length}
              </Text>
            </Text>
          </Ring>
          <View style={styles.summaryText}>
            <Text style={[styles.headline, { color: colors.text }]}>{t(headline)}</Text>
            <Text style={[styles.updated, { color: colors.textSecondary }]}>{updated}</Text>
          </View>
        </View>
        <View style={styles.legend}>
          {(
            [
              ["ok", ok],
              ["warning", warnings],
              ["noData", missing],
            ] as const
          )
            .filter(([, n]) => n > 0)
            .map(([state, n]) => (
              <View key={state} style={[styles.chip, { backgroundColor: colors.soft }]}>
                <View style={[styles.dot, { backgroundColor: dot[state] }]} />
                <Text style={[styles.chipText, { color: colors.text }]}>
                  {`${n} ${t(`device.check.${state}`)}`}
                </Text>
              </View>
            ))}
        </View>
      </View>

      <ListGroup>
        {checks.map((check, i) => {
          const label = t(`device.check.${check.state}`);
          return (
            <View
              key={check.id}
              accessible
              accessibilityLabel={`${check.name}: ${label}. ${check.detail}`}
              style={[
                styles.row,
                i > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: colors.softStrong,
                },
              ]}
            >
              <IconTile
                name={checkIcon[check.id] ?? "info"}
                tone={tone[check.state]}
                size={36}
              />
              <View style={styles.rowText}>
                {/* The badge drops below the name when a large font size leaves too little room. */}
                <View style={styles.rowHeader}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>{check.name}</Text>
                  <View style={[styles.chip, { backgroundColor: colors.soft }]}>
                    <View style={[styles.dot, { backgroundColor: dot[check.state] }]} />
                    <Text style={[styles.chipText, { color: colors.text }]}>{label}</Text>
                  </View>
                </View>
                <Text style={[styles.rowDetail, { color: colors.textSecondary }]}>
                  {check.detail}
                </Text>
              </View>
            </View>
          );
        })}
      </ListGroup>
    </View>
  );
}

// One segment per check, starting at the top and going clockwise.
function Ring({ colors, children }: { colors: string[]; children: ReactNode }) {
  const radius = (RING - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const slot = circumference / colors.length;
  // Round caps add half the stroke at each end, so the dash is shortened by a whole stroke.
  const dash = Math.max(0, slot - RING_GAP - STROKE);

  return (
    <View style={styles.ring}>
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        <G rotation={-90} origin={`${RING / 2}, ${RING / 2}`}>
          {colors.map((color, i) => (
            <Circle
              key={i}
              cx={RING / 2}
              cy={RING / 2}
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-(i * slot + (RING_GAP + STROKE) / 2)}
            />
          ))}
        </G>
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 12,
  },
  summary: {
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderCurve: "continuous",
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  ring: {
    width: RING,
    height: RING,
    alignItems: "center",
    justifyContent: "center",
  },
  ringValue: {
    fontSize: 18,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  ringTotal: {
    fontSize: 13,
    fontWeight: "600",
  },
  summaryText: {
    flex: 1,
  },
  headline: {
    fontSize: 17,
    fontWeight: "700",
  },
  updated: {
    marginTop: 2,
    fontSize: 12,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginHorizontal: 14,
    paddingVertical: 14,
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  rowHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  rowTitle: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: "600",
  },
  rowDetail: {
    fontSize: 13,
    lineHeight: 18,
  },
});
