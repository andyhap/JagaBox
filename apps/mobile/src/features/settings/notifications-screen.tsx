import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Text } from "@/components/text";
import { errorMessage } from "@/lib/api/client";
import { useColors } from "@/lib/colors";
import { useLanguage, useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";

import { TelegramSettings } from "./components/telegram-settings";
import { PageError, PageLoading, SettingsPage } from "./components/settings-page";
import {
  categoryKey,
  reasonKey,
  shortDeliveryTime,
  STATUS_KEYS,
} from "./notification-labels";
import {
  fetchDeliveries,
  MAX_PAGE_SIZE,
  PAGE_SIZE,
  type Delivery,
  type DeliveryPage,
  type DeliveryStatus,
} from "./notifications-service";

// While a message is still being sent, ask again this often, like the web card.
const PENDING_REFRESH_MS = 10_000;

type Fetched =
  | { status: "error"; message: string }
  | { status: "ready"; page: DeliveryPage; loadedAt: number };

type Load = { status: "loading" } | Fetched;

async function fetchPage(limit: number): Promise<Fetched> {
  try {
    return { status: "ready", page: await fetchDeliveries({ limit }), loadedAt: Date.now() };
  } catch (error) {
    return { status: "error", message: errorMessage(error) };
  }
}

// A reload asks for as many rows as are on screen, so "Load more" pages stay put.
function reloadLimit(load: Load): number {
  const shown = load.status === "ready" ? load.page.deliveries.length : 0;
  return Math.min(Math.max(shown, PAGE_SIZE), MAX_PAGE_SIZE);
}

// A reload can land while another page is arriving, so rows are kept unique by id.
function appendUnique(current: Delivery[], next: Delivery[]): Delivery[] {
  const seen = new Set(current.map((delivery) => delivery.id));
  return [...current, ...next.filter((delivery) => !seen.has(delivery.id))];
}

const STATUS_ICON = {
  pending: { name: "bell", tone: "info" },
  delivered: { name: "check", tone: "success" },
  failed: { name: "warning", tone: "critical" },
} as const satisfies Record<DeliveryStatus, { name: string; tone: string }>;

// Telegram delivery history for Master and Member alike (the API allows both). Setting up
// the bot and the routing is for the Master only.
export function NotificationsScreen() {
  const colors = useColors();
  const t = useT();
  const language = useLanguage();
  const user = useCurrentUser();
  const isMaster = user?.role === "master";
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState<string>();
  // Bumped after a quiet reload fails, so polling keeps going.
  const [pollAttempt, setPollAttempt] = useState(0);

  // Every request that replaces the list takes a number; only the latest one may
  // apply its answer. Leaving the page bumps it too, so nothing lands afterwards.
  const generation = useRef(0);
  useEffect(() => {
    const requests = generation;
    return () => {
      requests.current += 1;
    };
  }, []);

  useEffect(() => {
    generation.current += 1;
    const request = generation.current;
    void fetchPage(PAGE_SIZE).then((next) => {
      if (request === generation.current) setLoad(next);
    });
  }, []);

  const hasPending =
    load.status === "ready" &&
    load.page.deliveries.some((delivery) => delivery.status === "pending");

  useEffect(() => {
    if (!hasPending || loadingMore || refreshing) return;
    const limit = reloadLimit(load);
    const timer = setTimeout(() => {
      generation.current += 1;
      const request = generation.current;
      void fetchPage(limit).then((next) => {
        if (request !== generation.current) return;
        // A failed quiet reload keeps the rows on screen and tries again later.
        if (next.status === "ready") setLoad(next);
        else setPollAttempt((attempt) => attempt + 1);
      });
    }, PENDING_REFRESH_MS);
    return () => clearTimeout(timer);
  }, [hasPending, loadingMore, refreshing, load, pollAttempt]);

  async function refresh() {
    generation.current += 1;
    const request = generation.current;
    setRefreshing(true);
    setNotice(undefined);
    const next = await fetchPage(reloadLimit(load));
    setRefreshing(false);
    if (request !== generation.current) return;
    if (next.status === "ready") setLoad(next);
    else setNotice(next.message);
  }

  function retry() {
    generation.current += 1;
    const request = generation.current;
    setLoad({ status: "loading" });
    void fetchPage(PAGE_SIZE).then((next) => {
      if (request === generation.current) setLoad(next);
    });
  }

  async function loadMore() {
    if (load.status !== "ready" || !load.page.nextCursor) return;
    generation.current += 1;
    const request = generation.current;
    setLoadingMore(true);
    setNotice(undefined);
    try {
      const page = await fetchDeliveries({ limit: PAGE_SIZE, cursor: load.page.nextCursor });
      if (request !== generation.current) return;
      setLoad((current) =>
        current.status === "ready"
          ? {
              ...current,
              page: {
                summary: page.summary,
                deliveries: appendUnique(current.page.deliveries, page.deliveries),
                nextCursor: page.nextCursor,
              },
            }
          : current,
      );
    } catch (error) {
      if (request === generation.current) setNotice(errorMessage(error));
    } finally {
      setLoadingMore(false);
    }
  }

  // First on the same page in every state, so loading the history again keeps what was typed.
  const setup = isMaster && <TelegramSettings onTested={() => void refresh()} />;

  if (load.status === "loading") {
    return (
      <SettingsPage refreshing={refreshing} onRefresh={refresh}>
        {setup}
        <PageLoading label={t("notifications.loading")} />
      </SettingsPage>
    );
  }

  if (load.status === "error") {
    return (
      <SettingsPage refreshing={refreshing} onRefresh={refresh}>
        {setup}
        <PageError message={load.message} onRetry={retry} />
      </SettingsPage>
    );
  }

  const { summary, deliveries, nextCursor } = load.page;
  const tiles = [
    { key: "sent", label: t("notifications.summary.sent"), count: summary.sent, alert: false },
    {
      key: "delivered",
      label: t("notifications.summary.delivered"),
      count: summary.delivered,
      alert: false,
    },
    {
      key: "failed",
      label: t("notifications.summary.failed"),
      count: summary.failed,
      alert: summary.failed > 0,
    },
  ];

  return (
    <SettingsPage refreshing={refreshing} onRefresh={refresh}>
      {setup}
      <View style={styles.block}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
          {t("notifications.summaryTitle")}
        </Text>
        <View style={styles.tiles}>
          {tiles.map((tile) => (
            <View
              key={tile.key}
              accessible
              accessibilityLabel={`${tile.label}: ${tile.count}`}
              style={[styles.tile, { backgroundColor: colors.surface }]}
            >
              <Text
                style={[
                  styles.tileCount,
                  { color: tile.alert ? colors.critical : colors.text },
                ]}
              >
                {tile.count}
              </Text>
              <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>
                {tile.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.block}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
          {t("notifications.messagesTitle")}
        </Text>
        {deliveries.length === 0 ? (
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {t("notifications.empty")}
          </Text>
        ) : (
          <ListGroup>
            {deliveries.map((delivery, index) => {
              const category = categoryKey(delivery.category);
              const reason = reasonKey(delivery.errorCode);
              const time = shortDeliveryTime(delivery.sentAt, load.loadedAt, language);
              const icon = STATUS_ICON[delivery.status];
              return (
                <ListRow
                  key={delivery.id}
                  first={index === 0}
                  showChevron={false}
                  leading={<IconTile name={icon.name} tone={icon.tone} />}
                  title={category ? t(category) : delivery.category}
                  subtitle={reason ? `${time} · ${t(reason)}` : time}
                  value={t(STATUS_KEYS[delivery.status])}
                />
              );
            })}
          </ListGroup>
        )}
      </View>

      {notice && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.note, styles.center, { color: colors.critical }]}
        >
          {notice}
        </Text>
      )}

      {nextCursor && (
        <Button
          variant="secondary"
          label={t("notifications.loadMore")}
          loading={loadingMore}
          onPress={() => void loadMore()}
        />
      )}

      <Text style={[styles.note, { color: colors.textSecondary }]}>
        {t("notifications.footnote")}
      </Text>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: 10,
  },
  heading: {
    marginLeft: 4,
    fontSize: 18,
    fontWeight: "700",
  },
  tiles: {
    flexDirection: "row",
    gap: 10,
  },
  tile: {
    flex: 1,
    gap: 2,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderCurve: "continuous",
  },
  tileCount: {
    fontSize: 24,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  tileLabel: {
    fontSize: 13,
  },
  note: {
    marginLeft: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  center: {
    marginLeft: 0,
    textAlign: "center",
  },
});
