import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { Icon, IconTile, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import type { DeviceState } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

import { StateBadge } from "./state-badge";

const ORB = 48;

export type HeroBoard = {
  kind: string;
  icon: IconName;
  name: string;
  state: DeviceState;
  lastSeen: string;
};

/**
 * The safe at a glance: whether the controller is reachable, when it last spoke, and each
 * board with its own state. A ring pulses out of the orb while the controller is online.
 */
export function StatusHero({
  deviceName,
  state,
  stateLabel,
  summary,
  boards,
  note,
}: {
  deviceName: string;
  state: DeviceState;
  stateLabel: string;
  summary: string;
  boards: HeroBoard[];
  note: string;
}) {
  const colors = useColors();
  const t = useT();
  const online = state === "online";
  const tone = online ? colors.tile.success : state === "offline" ? colors.tile.critical : colors.tile.neutral;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View accessible style={styles.top}>
        <Orb color={tone} online={online} />
        <View style={styles.heading}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
            {deviceName}
          </Text>
          <View style={styles.stateRow}>
            <View style={[styles.stateDot, { backgroundColor: tone }]} />
            <Text style={[styles.stateText, { color: colors.text }]}>{stateLabel}</Text>
          </View>
        </View>
      </View>

      <Text style={[styles.summary, { color: colors.textSecondary }]}>{summary}</Text>

      {/* On the card's own surface: the secondary text falls under 4.5:1 on the soft fill. */}
      <View>
        {boards.map((board) => (
          <View
            key={board.kind}
            accessible
            style={[styles.board, { borderTopColor: colors.softStrong }]}
          >
            <IconTile name={board.icon} tone="info" size={30} />
            <View style={styles.boardText}>
              <Text numberOfLines={1} style={[styles.boardName, { color: colors.text }]}>
                {board.name}
              </Text>
              <Text numberOfLines={1} style={[styles.boardSeen, { color: colors.textSecondary }]}>
                {t("mon.lastSeen", { time: board.lastSeen })}
              </Text>
            </View>
            <StateBadge state={board.state} />
          </View>
        ))}
      </View>

      <View style={styles.noteRow}>
        <Icon name="info" color={colors.textSecondary} size={14} />
        <Text style={[styles.note, { color: colors.textSecondary }]}>{note}</Text>
      </View>
    </View>
  );
}

function Orb({ color, online }: { color: string; online: boolean }) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.set(
      online
        ? withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false)
        : withTiming(0, { duration: 200 }),
    );
  }, [online, pulse]);

  const ring = useAnimatedStyle(() => ({
    opacity: online ? 0.45 * (1 - pulse.value) : 0,
    transform: [{ scale: 1 + pulse.value * 0.55 }],
  }));

  return (
    <View aria-hidden style={styles.orbBox}>
      <Animated.View style={[styles.orb, styles.ring, { backgroundColor: color }, ring]} />
      <View style={[styles.orb, { backgroundColor: color }]}>
        <Icon name={online ? "online" : "offline"} color="#FFFFFF" size={22} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderCurve: "continuous",
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  orbBox: {
    width: ORB,
    height: ORB,
    alignItems: "center",
    justifyContent: "center",
  },
  orb: {
    width: ORB,
    height: ORB,
    borderRadius: ORB / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
  },
  heading: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  stateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stateDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stateText: {
    fontSize: 14,
    fontWeight: "600",
  },
  summary: {
    fontSize: 14,
    lineHeight: 20,
  },
  board: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  boardText: {
    flex: 1,
    gap: 2,
  },
  boardName: {
    fontSize: 15,
    fontWeight: "600",
  },
  boardSeen: {
    fontSize: 12,
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  note: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
