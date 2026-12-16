import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

import { DetailRow } from "@/components/detail-row";
import { DeviceDiagnostics } from "@/components/device-diagnostics";
import { IconTile } from "@/components/icon";
import { ListGroup } from "@/components/list-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { StateBadge } from "@/features/monitoring/components/state-badge";
import { useColors } from "@/lib/colors";
import {
  connectionStage,
  type DeviceConnection,
  type DeviceState,
} from "@/lib/device-connection";
import { useT } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/use-reduce-motion";

// Matches the horizontal padding of the sheet and the Settings page, so the carousel can
// run to the screen edges while its cards line up with the content above.
const EDGE = 16;
const CARD_GAP = 10;
// How much of the next card shows, so it reads as something to swipe.
const PEEK = 24;

// The badge beside it says the same in words.
const boardTone = (state: DeviceState) =>
  state === "online" ? "success" : state === "offline" ? "critical" : "neutral";

// The read-only sections of the web's Device Connection page, for Master and Member.
export function DeviceDetails({ connection }: { connection: DeviceConnection | null }) {
  const colors = useColors();
  const t = useT();
  const { boards, label, count } = connectionStage(connection, t);
  const controller = boards[0];
  const safe = connection?.smart_safe;
  const deviceId = safe?.device_id ?? "—";
  const registration = safe
    ? t(`device.registration.${safe.registration_status}`)
    : controller.label;

  return (
    <>
      <ListGroup>
        <View style={styles.identity}>
          <IconTile name="lock" tone="brand" size={44} />
          <View
            accessible
            accessibilityLabel={`${t("device.id")}: ${deviceId}. ${t("device.registration")}: ${registration}`}
            style={styles.identityText}
          >
            <Text style={[styles.idLabel, { color: colors.textSecondary }]}>{t("device.id")}</Text>
            <Text selectable style={[styles.idValue, { color: colors.text }]}>
              {deviceId}
            </Text>
          </View>
          <View aria-hidden style={[styles.pill, { backgroundColor: colors.soft }]}>
            <View
              style={[
                styles.pillDot,
                {
                  backgroundColor:
                    safe?.registration_status === "active"
                      ? colors.tile.success
                      : safe
                        ? colors.tile.warning
                        : colors.neutral,
                },
              ]}
            />
            <Text style={[styles.pillText, { color: colors.text }]}>{registration}</Text>
          </View>
        </View>
        <DetailRow label={t("sheet.lastSync")} value={controller.lastSeen} />
      </ListGroup>

      <Section title={t("device.status")}>
        <View style={styles.boards}>
          {count && (
            <View accessible style={[styles.stage, { backgroundColor: colors.surface }]}>
              <Text style={[styles.name, { color: colors.text }]}>{label}</Text>
              <Text style={[styles.count, { color: colors.textSecondary }]}>{count}</Text>
              {/* One segment per board, in the order of the cards below. */}
              <View style={styles.segments}>
                {boards.map((board) => (
                  <View
                    key={board.kind}
                    style={[
                      styles.segment,
                      { backgroundColor: colors.tile[boardTone(board.state)] },
                    ]}
                  />
                ))}
              </View>
            </View>
          )}
          <BoardCarousel boards={boards} />
        </View>
      </Section>

      {connection && (
        <Section title={t("device.diagnostics")}>
          <DeviceDiagnostics connection={connection} />
        </Section>
      )}
    </>
  );
}

type Board = ReturnType<typeof connectionStage>["boards"][number];

// One card per board, swiped sideways, with a dot per card under it. The dots follow the
// swipe as it happens: the current one narrows and fades while the next one grows.
function BoardCarousel({ boards }: { boards: Board[] }) {
  const colors = useColors();
  const t = useT();
  const reduceMotion = useReduceMotion();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const offset = useSharedValue(0);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);

  const cardWidth = Math.max(0, width - PEEK);
  const interval = cardWidth + CARD_GAP;
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.set(event.contentOffset.x);
  });

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {width > 0 && (
        <Animated.ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={interval}
          disableIntervalMomentum
          scrollEventThrottle={16}
          onScroll={onScroll}
          // Only the screen reader state needs the page; the dots read the offset directly.
          onMomentumScrollEnd={({ nativeEvent }) => {
            setPage(
              Math.min(
                boards.length - 1,
                Math.max(0, Math.round(nativeEvent.contentOffset.x / interval)),
              ),
            );
          }}
          style={styles.carousel}
          contentContainerStyle={styles.track}
        >
          {boards.map((board) => (
            <ListGroup key={board.kind} style={{ width: cardWidth }}>
              <View accessible style={styles.header}>
                <IconTile
                  name={board.kind === "esp32" ? "components" : "camera"}
                  tone={boardTone(board.state)}
                  size={40}
                />
                <Text style={[styles.name, { color: colors.text }]}>{board.boardName}</Text>
                <StateBadge state={board.state} />
              </View>
              <DetailRow label={t("device.heartbeat")} value={board.lastSeen} />
              <DetailRow label={t("device.firmware")} value={board.firmware} />
              <DetailRow label={t("device.rssi")} value={board.rssi} />
            </ListGroup>
          ))}
        </Animated.ScrollView>
      )}
      {boards.length > 1 && (
        <View style={styles.dots}>
          {boards.map((board, i) => (
            <Pressable
              key={board.kind}
              accessibilityRole="button"
              accessibilityLabel={board.boardName}
              accessibilityState={{ selected: i === page }}
              hitSlop={8}
              onPress={() => {
                setPage(i);
                scroll.current?.scrollTo({ x: i * interval, animated: !reduceMotion });
              }}
            >
              <PageDot
                index={i}
                offset={offset}
                interval={interval}
                on={colors.text}
                off={colors.softStrong}
              />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const DOT = 6;
const DOT_ACTIVE = 18;

function PageDot({
  index,
  offset,
  interval,
  on,
  off,
}: {
  index: number;
  offset: SharedValue<number>;
  interval: number;
  on: string;
  off: string;
}) {
  // 0 while its card is in place, 1 once the swipe is a whole card away from it.
  const style = useAnimatedStyle(() => {
    const away = interval > 0
      ? Math.min(1, Math.abs(offset.value / interval - index))
      : index === 0 ? 0 : 1;
    return {
      width: interpolate(away, [0, 1], [DOT_ACTIVE, DOT], Extrapolation.CLAMP),
      backgroundColor: interpolateColor(away, [0, 1], [on, off]),
    };
  });

  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  // The badge drops below the ID when a large font size leaves too little room.
  identity: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  identityText: {
    flexGrow: 1,
    flexShrink: 1,
  },
  idLabel: {
    fontSize: 13,
  },
  idValue: {
    marginTop: 2,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: 0.3,
    fontVariant: ["tabular-nums"],
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pillText: {
    fontSize: 13,
    fontWeight: "600",
  },
  boards: {
    gap: 12,
  },
  stage: {
    padding: 16,
    borderRadius: 16,
    borderCurve: "continuous",
  },
  count: {
    marginTop: 2,
    fontSize: 14,
  },
  segments: {
    flexDirection: "row",
    gap: 6,
    marginTop: 12,
  },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  carousel: {
    marginHorizontal: -EDGE,
  },
  // Rows stretch, so cards with less text keep the height of the tallest one.
  track: {
    gap: CARD_GAP,
    paddingHorizontal: EDGE,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
  },
  dot: {
    height: DOT,
    borderRadius: DOT / 2,
  },
  // The badge drops below the name when a large font size leaves too little room.
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  name: {
    flexGrow: 1,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "600",
  },
});
