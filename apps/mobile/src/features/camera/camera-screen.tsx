import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActiveFilters, type ActiveFilter } from "@/components/active-filters";
import { Button } from "@/components/button";
import { FilterChipRow } from "@/components/filter-chip-row";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { SearchBar } from "@/components/search-bar";
import { useColors } from "@/lib/colors";
import { moveSamplesToRecentDays } from "@/lib/dates";
import { deviceStatus, useDeviceConnection } from "@/lib/device-connection";
import { useT } from "@/lib/i18n";

import { EvidenceCard } from "./components/evidence-card";
import { EvidenceFilterSheet } from "./components/evidence-filter-sheet";
import { EvidenceSheet } from "./components/evidence-sheet";
import { demoEvidence, uploadStatuses, type DemoEvidence } from "./demo-data";
import {
  defaultEvidenceFilters,
  filterEvidence,
  isDefaultEvidenceFilters,
  sheetFilterCount,
  type EvidenceFilters,
} from "./evidence-filters";

// A gallery of sample photo records, two to a row, newest first. Nothing here is
// captured or streamed: the page says so before the gallery, and every picture is a
// drawing labelled as one. The web page's pagination is left out; six items scroll.
export function CameraScreen() {
  const colors = useColors();
  const t = useT();
  const { top } = useSafeAreaInsets();
  const camera = deviceStatus(useDeviceConnection(), "esp32_cam", t);
  const [filters, setFilters] = useState<EvidenceFilters>(defaultEvidenceFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<DemoEvidence | null>(null);
  // Date ranges are measured from when the page opened.
  const [now] = useState(() => Date.now());
  const items = useMemo(() => moveSamplesToRecentDays(demoEvidence, "capturedAt", now), [now]);

  // Every filter but the status, so each chip can say what it would leave.
  const beforeStatus = filterEvidence(items, filters, now, t.text, "status");
  const matches =
    filters.status === "all"
      ? beforeStatus
      : beforeStatus.filter((item) => item.status === filters.status);
  const rows = pairs(matches);

  const update = (patch: Partial<EvidenceFilters>) =>
    setFilters((previous) => ({ ...previous, ...patch }));

  // The sheet's filters in use, as tokens on the page that remove themselves.
  const active: ActiveFilter[] = [];
  if (filters.range !== defaultEvidenceFilters.range) {
    active.push({
      key: "range",
      label: t(`date.range.${filters.range}`),
      onRemove: () => update({ range: defaultEvidenceFilters.range }),
    });
  }
  if (filters.trigger !== "all") {
    active.push({
      key: "trigger",
      label: t(`camera.trigger.${filters.trigger}`),
      onRemove: () => update({ trigger: "all" }),
    });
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
                subtitle={t("camera.sampleSub")}
              />
            </ListGroup>
          </View>

          <View style={styles.controls}>
            <View style={styles.inset}>
              <SearchBar
                value={filters.query}
                placeholder={t("camera.search")}
                onChangeText={(query) => update({ query })}
              />
            </View>
            <FilterChipRow
              options={uploadStatuses.map((status) => ({
                value: status,
                label: t(`camera.status.${status}`),
                count: beforeStatus.filter((item) => item.status === status).length,
              }))}
              selected={filters.status}
              total={beforeStatus.length}
              sheetFilters={sheetFilterCount(filters)}
              countLabel={(label, n) => t("camera.chipA11y", { label, n })}
              onSelect={(status) => update({ status })}
              onOpenFilters={() => setFiltersOpen(true)}
            />
            {active.length > 0 ? (
              <View style={styles.inset}>
                <ActiveFilters filters={active} />
              </View>
            ) : null}
            <View style={[styles.inset, styles.summary]}>
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.summaryText, { color: colors.textSecondary }]}
              >
                {t("camera.shown", { n: matches.length, total: items.length })}
              </Text>
              {!isDefaultEvidenceFilters(filters) ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => setFilters(defaultEvidenceFilters)}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={[styles.clear, { color: colors.brandDeep }]}>
                    {t("common.clearFilters")}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={styles.inset}>
            {rows.length === 0 ? (
              <View style={[styles.empty, { backgroundColor: colors.surface }]}>
                <IconTile name="camera" tone="neutral" size={44} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {t("camera.emptyTitle")}
                </Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  {t("camera.emptySub")}
                </Text>
                <View style={styles.emptyAction}>
                  <Button
                    variant="secondary"
                    label={t("common.clearFilters")}
                    onPress={() => setFilters(defaultEvidenceFilters)}
                  />
                </View>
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
        </View>
      </ScrollView>

      <EvidenceFilterSheet
        visible={filtersOpen}
        items={items}
        now={now}
        filters={filters}
        onChange={update}
        onClose={() => setFiltersOpen(false)}
      />
      <EvidenceSheet item={selected} onClose={() => setSelected(null)} />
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
