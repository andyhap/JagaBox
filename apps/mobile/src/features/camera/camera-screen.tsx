import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActiveFilters, type ActiveFilter } from "@/components/active-filters";
import { Appear, useStagger } from "@/components/appear";
import { Button } from "@/components/button";
import { LoadMoreButton } from "@/components/load-more-button";
import { FilterChipRow } from "@/components/filter-chip-row";
import { FLOATING_CLEAR_SPACE, FLOATING_SEARCH_SPACE, FloatingSearchBar } from "@/components/floating-search-bar";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Skeleton } from "@/components/skeleton";
import { Text } from "@/components/text";
import { errorMessage } from "@/lib/api/client";
import { useColors } from "@/lib/colors";
import { deviceStatus, useDeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";
import { useTabBarInset, useTabBarScroll } from "@/lib/tab-bar-inset";
import {
  fetchEvidence,
  parseRef,
  rangeKey,
  reasonKey,
  reasons,
  usePagedList,
  type AlarmReason,
  type EvidenceItem,
  type EvidencePage,
  type RangeKey,
} from "@/lib/smartsafe";

import { EvidenceCard } from "./components/evidence-card";
import { DEFAULT_RANGE, EvidenceFilterSheet } from "./components/evidence-filter-sheet";
import { EvidenceSheet } from "./components/evidence-sheet";

const PAGE_SIZE = 20;

// Alarm photos from the ESP32-CAM, two to a row, newest first. Photos are taken only
// on alarm; a missing photo is an "Alarm photo not received" event, counted at the top.
export function CameraScreen() {
  const colors = useColors();
  const tabBarInset = useTabBarInset();
  const onTabScroll = useTabBarScroll();
  const t = useT();
  const { top } = useSafeAreaInsets();
  const user = useCurrentUser();
  const camera = deviceStatus(useDeviceConnection(), "esp32_cam", t);
  const params = useLocalSearchParams<{ ref?: string }>();
  const [search, setSearch] = useState("");
  const [range, setRange] = useState<RangeKey>(DEFAULT_RANGE);
  const [reason, setReason] = useState<AlarmReason | "all">("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<EvidenceItem | null>(null);
  const [summary, setSummary] = useState<EvidencePage["summary"] | null>(null);

  // A link from another tab (?ref=) searches for that photo once, then is cleared.
  const [linked, setLinked] = useState<string | undefined>(undefined);
  if (params.ref !== linked) {
    setLinked(params.ref);
    if (params.ref) {
      setSearch(params.ref.slice(0, 20));
      setRange("90d");
      setReason("all");
    }
  }
  useEffect(() => {
    if (params.ref) router.setParams({ ref: undefined });
  }, [params.ref]);

  const parsed = parseRef(search);
  const [ref, setRef] = useState("");
  useEffect(() => {
    if (parsed === undefined) return;
    const timer = setTimeout(() => setRef(parsed), 300);
    return () => clearTimeout(timer);
  }, [parsed]);

  const query = { range, ...(reason !== "all" && { reason }), ...(ref && { ref }) };
  const key = JSON.stringify(query);
  const list = usePagedList(async (cursor) => {
    const page = await fetchEvidence({ ...query, limit: PAGE_SIZE, cursor });
    setSummary(page.summary);
    return { items: page.evidence, next: page.next_cursor };
  }, key);
  const items = list.items;
  const rows = pairs(items ?? []);
  // New photos, such as the page Load more adds, rise in one after another.
  const entranceDelay = useStagger(items?.map((item) => item.id) ?? []);
  const filtered = search !== "" || range !== DEFAULT_RANGE || reason !== "all";

  const clear = () => {
    setSearch("");
    setRef("");
    setRange(DEFAULT_RANGE);
    setReason("all");
  };

  const active: ActiveFilter[] = [];
  if (range !== DEFAULT_RANGE) {
    active.push({ key: "range", label: t(rangeKey[range]), onRemove: () => setRange(DEFAULT_RANGE) });
  }

  return (
    // The tab bar floats over the bottom, so the content is padded by it instead.
    <View
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.canvas, paddingTop: top }]}
    >
      {/* A virtualized list: only the rows near the screen are mounted, so photos far
          below are not fetched until the user scrolls to them. */}
      <FlatList
        data={items ? rows : []}
        keyExtractor={([left]) => left.id}
        renderItem={({ item: [left, right] }) => (
          <View style={[styles.inset, styles.gridRow]}>
            <Appear delay={entranceDelay(left.id)} style={styles.spacer}>
              <EvidenceCard item={left} onPress={() => setSelected(left)} />
            </Appear>
            {right ? (
              <Appear delay={entranceDelay(right.id)} style={styles.spacer}>
                <EvidenceCard item={right} onPress={() => setSelected(right)} />
              </Appear>
            ) : (
              <View style={styles.spacer} />
            )}
          </View>
        )}
        ItemSeparatorComponent={RowGap}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: tabBarInset + FLOATING_SEARCH_SPACE + (filtered ? FLOATING_CLEAR_SPACE : 0) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        onScroll={onTabScroll}
        scrollEventThrottle={16}
        ListEmptyComponent={
          !items ? (
            list.error ? undefined : <EvidenceSkeleton />
          ) : (
            <View style={styles.inset}>
              <View style={[styles.empty, { backgroundColor: colors.surface }]}>
                <IconTile name="camera" tone="neutral" size={44} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("camera.emptyTitle")}</Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>{t("camera.emptySub")}</Text>
                {filtered ? (
                  <View style={styles.emptyAction}>
                    <Button variant="secondary" label={t("common.clearFilters")} onPress={clear} />
                  </View>
                ) : null}
              </View>
            </View>
          )
        }
        ListFooterComponent={
          list.hasMore ? (
            <View style={[styles.inset, styles.footer]}>
              <LoadMoreButton loading={list.loadingMore} onPress={() => void list.loadMore()} />
            </View>
          ) : undefined
        }
        ListHeaderComponent={
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {t("screen.cameraEvidence")}
          </Text>

          <View style={styles.inset}>
            <ListGroup>
              <ListRow
                first
                showChevron={false}
                leading={<IconTile name="camera" tone="neutral" />}
                title={`ESP32-CAM · ${camera.label}`}
                subtitle={
                  summary
                    ? t("camera.summary", { photos: summary.photos, linked: summary.linked })
                    : t("camera.onAlarmOnly")
                }
              />
              <ListRow
                leading={<IconTile name="warning" tone="warning" />}
                title={t("camera.uploadFailures")}
                value={summary ? String(summary.upload_failures_24h) : "—"}
                subtitle={t("camera.uploadFailuresSub")}
                onPress={() =>
                  router.navigate({ pathname: "/alerts-events", params: { code: "camera.upload_failed", range: "24h" } })
                }
              />
            </ListGroup>
          </View>

          {/* Search, the filter button and Clear filters float at the bottom; the chips stay up here as quick picks. */}
          <View style={styles.controls}>
            <FilterChipRow
              options={reasons.map((value) => ({ value, label: t(reasonKey[value]) }))}
              selected={reason}
              countLabel={(label, n) => t("camera.chipA11y", { label, n })}
              onSelect={setReason}
            />
            {active.length > 0 ? (
              <View style={styles.inset}>
                <ActiveFilters filters={active} />
              </View>
            ) : null}
            <View style={[styles.inset, styles.summary]}>
              <Text accessibilityLiveRegion="polite" style={[styles.summaryText, { color: colors.textSecondary }]}>
                {items ? t("camera.shown", { n: items.length }) : t("common.loading")}
              </Text>
            </View>
            {list.error ? (
              <Text style={[styles.inset, styles.hint, { color: colors.textSecondary }]}>{errorMessage(list.error)}</Text>
            ) : null}
          </View>
        </View>
        }
      />

      <FloatingSearchBar
        value={search}
        placeholder={t("camera.search")}
        hint={parsed === undefined ? t("search.refHint") : undefined}
        onChangeText={setSearch}
        filterCount={(range !== DEFAULT_RANGE ? 1 : 0) + (reason !== "all" ? 1 : 0)}
        onOpenFilters={() => setFiltersOpen(true)}
        onClear={filtered ? clear : undefined}
      />

      <EvidenceFilterSheet
        visible={filtersOpen}
        range={range}
        reason={reason}
        onRangeChange={setRange}
        onReasonChange={setReason}
        onClose={() => setFiltersOpen(false)}
      />
      <EvidenceSheet
        item={selected}
        canDelete={user?.role === "master"}
        onDeleted={() => {
          setSelected(null);
          list.reload();
        }}
        onClose={() => setSelected(null)}
      />
    </View>
  );
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

// Stands in for the first two rows of photo cards while the list loads.
function EvidenceSkeleton() {
  const colors = useColors();
  const t = useT();
  return (
    <View accessible accessibilityLabel={t("common.loading")} style={[styles.inset, styles.skeletonGrid]}>
      {[0, 1].map((row) => (
        <View key={row} style={styles.gridRow}>
          {[0, 1].map((cell) => (
            <View key={cell} style={[styles.skeletonCard, { backgroundColor: colors.surface }]}>
              <Skeleton height={112} radius={12} />
              <Skeleton width="80%" height={12} radius={6} style={styles.skeletonLine} />
              <Skeleton width="55%" height={10} radius={5} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

// Two cards to a row; an odd last card keeps half the width.
function pairs<T>(list: T[]): [T, T | undefined][] {
  const rows: [T, T | undefined][] = [];
  for (let i = 0; i < list.length; i += 2) rows.push([list[i], list[i + 1]]);
  return rows;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    alignSelf: "center",
    width: "100%",
    maxWidth: 720,
    paddingTop: 8,
  },
  header: {
    gap: 22,
    marginBottom: 22,
  },
  rowGap: {
    height: 12,
  },
  footer: {
    marginTop: 22,
  },
  skeletonGrid: {
    gap: 12,
  },
  skeletonCard: {
    flex: 1,
    gap: 8,
    padding: 8,
    borderRadius: 16,
    borderCurve: "continuous",
  },
  skeletonLine: {
    marginTop: 6,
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
  controls: {
    gap: 12,
  },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 24,
  },
  hint: {
    marginTop: 6,
    fontSize: 13,
  },
  summaryText: {
    flex: 1,
    fontSize: 13,
  },
  gridRow: {
    flexDirection: "row",
    gap: 12,
  },
  spacer: {
    flex: 1,
  },
  empty: {
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 28,
    borderRadius: 16,
  },
  emptyTitle: {
    marginTop: 6,
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  emptySub: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  emptyAction: {
    alignSelf: "stretch",
    marginTop: 8,
  },
});
