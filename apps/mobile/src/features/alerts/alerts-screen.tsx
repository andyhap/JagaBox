import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActiveFilters, type ActiveFilter } from "@/components/active-filters";
import { Button } from "@/components/button";
import { FilterChipRow } from "@/components/filter-chip-row";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { SearchBar } from "@/components/search-bar";
import { Section } from "@/components/section";
import { useColors } from "@/lib/colors";
import { moveSamplesToRecentDays } from "@/lib/dates";
import { useT } from "@/lib/i18n";

import { EventDetailSheet } from "./components/event-detail-sheet";
import { EventRow } from "./components/event-row";
import { FilterSheet } from "./components/filter-sheet";
import { demoLogEvents, severities, type DemoLogEvent } from "./demo-data";
import {
  defaultFilters,
  filterEvents,
  groupByDay,
  isDefaultFilters,
  sheetFilterCount,
  type EventFilters,
} from "./event-filters";
import { dayLabel, severityKey } from "./format";

// The event history, newest first and grouped by day. Every row is sample data from
// the design reference, and the page says so before the list starts. A phone shows the
// whole (short) sample list by scrolling, so the web page's pagination is left out.
export function AlertsScreen() {
  const colors = useColors();
  const t = useT();
  const { top } = useSafeAreaInsets();
  const [filters, setFilters] = useState<EventFilters>(defaultFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<DemoLogEvent | null>(null);
  // Date ranges and "Today" are measured from when the page opened.
  const [now] = useState(() => Date.now());
  const events = useMemo(() => moveSamplesToRecentDays(demoLogEvents, "occurredAt", now), [now]);
  // Other tabs open one event here with ?event=<id>, such as Camera's "View event".
  const { event: linkedId } = useLocalSearchParams<{ event?: string }>();
  const shown = selected ?? events.find((event) => event.id === linkedId) ?? null;

  const sources = useMemo(
    () =>
      [...new Set(demoLogEvents.map((event) => event.source))].sort((a, b) =>
        t.text(a).localeCompare(t.text(b)),
      ),
    [t],
  );

  // Every filter but the severity, so each chip can say what it would leave.
  const beforeSeverity = filterEvents(events, filters, now, t.text, "severity");
  const matches =
    filters.severity === "all"
      ? beforeSeverity
      : beforeSeverity.filter((event) => event.severity === filters.severity);
  const groups = groupByDay(matches, now);
  const filtered = !isDefaultFilters(filters);

  const update = (patch: Partial<EventFilters>) =>
    setFilters((previous) => ({ ...previous, ...patch }));

  // The sheet's filters in use, as tokens on the page that remove themselves.
  const active: ActiveFilter[] = [];
  if (filters.range !== defaultFilters.range) {
    active.push({
      key: "range",
      label: t(`date.range.${filters.range}`),
      onRemove: () => update({ range: defaultFilters.range }),
    });
  }
  if (filters.type !== "all") {
    active.push({
      key: "type",
      label: t(`alerts.type.${filters.type}`),
      onRemove: () => update({ type: "all" }),
    });
  }
  if (filters.source !== "all") {
    active.push({
      key: "source",
      label: t.text(filters.source),
      onRemove: () => update({ source: "all" }),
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
            {t("screen.alertsEvents")}
          </Text>

          <View style={styles.inset}>
            <ListGroup>
              <ListRow
                first
                showChevron={false}
                leading={<IconTile name="offline" tone="neutral" />}
                title={t("alerts.sampleTitle")}
                subtitle={t("alerts.sampleSub")}
              />
            </ListGroup>
          </View>

          <View style={styles.controls}>
            <View style={styles.inset}>
              <SearchBar
                value={filters.query}
                placeholder={t("alerts.search")}
                onChangeText={(query) => update({ query })}
              />
            </View>
            <FilterChipRow
              options={severities.map((severity) => ({
                value: severity,
                label: t(severityKey[severity]),
                count: beforeSeverity.filter((event) => event.severity === severity).length,
              }))}
              selected={filters.severity}
              total={beforeSeverity.length}
              sheetFilters={sheetFilterCount(filters)}
              countLabel={(label, n) => t("alerts.chipA11y", { label, n })}
              onSelect={(severity) => update({ severity })}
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
                {t("alerts.shown", { n: matches.length, total: events.length })}
              </Text>
              {filtered ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => setFilters(defaultFilters)}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={[styles.clear, { color: colors.brandDeep }]}>
                    {t("common.clearFilters")}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {groups.length === 0 ? (
            <View style={styles.inset}>
              <View style={[styles.empty, { backgroundColor: colors.surface }]}>
                <IconTile name="search" tone="neutral" size={44} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {t("alerts.emptyTitle")}
                </Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  {t("alerts.emptySub")}
                </Text>
                <View style={styles.emptyAction}>
                  <Button
                    variant="secondary"
                    label={t("common.clearFilters")}
                    onPress={() => setFilters(defaultFilters)}
                  />
                </View>
              </View>
            </View>
          ) : (
            groups.map((group) => (
              <Section key={group.daysAgo} title={dayLabel(t, group)}>
                <View style={styles.inset}>
                  <ListGroup>
                    {group.events.map((event, index) => (
                      <EventRow
                        key={event.id}
                        event={event}
                        first={index === 0}
                        onPress={() => setSelected(event)}
                      />
                    ))}
                  </ListGroup>
                </View>
              </Section>
            ))
          )}
        </View>
      </ScrollView>

      <FilterSheet
        visible={filtersOpen}
        events={events}
        now={now}
        filters={filters}
        sources={sources}
        onChange={update}
        onClose={() => setFiltersOpen(false)}
      />
      <EventDetailSheet
        event={shown}
        onClose={() => {
          setSelected(null);
          // Consumed once, so returning to the tab does not open the sheet again.
          if (linkedId) router.setParams({ event: undefined });
        }}
      />
    </View>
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
