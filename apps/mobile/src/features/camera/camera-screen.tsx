import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActiveFilters, type ActiveFilter } from "@/components/active-filters";
import { Button } from "@/components/button";
import { FilterChipRow } from "@/components/filter-chip-row";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { SearchBar } from "@/components/search-bar";
import { errorMessage } from "@/lib/api/client";
import { useColors } from "@/lib/colors";
import { deviceStatus, useDeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";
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
import { EvidenceFilterSheet } from "./components/evidence-filter-sheet";
import { EvidenceSheet } from "./components/evidence-sheet";

const PAGE_SIZE = 20;
const DEFAULT_RANGE: RangeKey = "30d";

// Alarm photos from the ESP32-CAM, two to a row, newest first (JB-022). Photos are taken only
// on alarm; a missing photo is an "Alarm photo not received" event, counted at the top.
export function CameraScreen() {
  const colors = useColors();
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
    // The tab bar sits below the screen, so only the top inset is applied here.
    <View
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.canvas, paddingTop: top }]}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.inner}>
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

          <View style={styles.controls}>
            <View style={styles.inset}>
              <SearchBar value={search} placeholder={t("camera.search")} onChangeText={setSearch} />
              {parsed === undefined ? (
                <Text style={[styles.hint, { color: colors.textSecondary }]}>{t("search.refHint")}</Text>
              ) : null}
            </View>
            <FilterChipRow
              options={reasons.map((value) => ({ value, label: t(reasonKey[value]) }))}
              selected={reason}
              sheetFilters={range !== DEFAULT_RANGE ? 1 : 0}
              countLabel={(label, n) => t("camera.chipA11y", { label, n })}
              onSelect={setReason}
              onOpenFilters={() => setFiltersOpen(true)}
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
              {filtered ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={clear}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={[styles.clear, { color: colors.brandDeep }]}>{t("common.clearFilters")}</Text>
                </Pressable>
              ) : null}
            </View>
            {list.error ? (
              <Text style={[styles.inset, styles.hint, { color: colors.textSecondary }]}>{errorMessage(list.error)}</Text>
            ) : null}
          </View>

          <View style={styles.inset}>
            {items && rows.length === 0 ? (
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
            ) : (
              <View style={styles.grid}>
                {rows.map(([left, right]) => (
                  <View key={left.id} style={styles.gridRow}>
                    <EvidenceCard item={left} onPress={() => setSelected(left)} />
                    {right ? (
                      <EvidenceCard item={right} onPress={() => setSelected(right)} />
                    ) : (
                      <View style={styles.spacer} />
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>

          {list.hasMore ? (
            <View style={styles.inset}>
              <Button
                variant="secondary"
                label={t("notifications.loadMore")}
                loading={list.loadingMore}
                onPress={() => void list.loadMore()}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>

      <EvidenceFilterSheet
        visible={filtersOpen}
        range={range}
        onChange={setRange}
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
  clear: {
    fontSize: 14,
    fontWeight: "600",
  },
  grid: {
    gap: 12,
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
