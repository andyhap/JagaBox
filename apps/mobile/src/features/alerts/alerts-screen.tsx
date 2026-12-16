import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActiveFilters, type ActiveFilter } from "@/components/active-filters";
import { Appear, useStagger } from "@/components/appear";
import { Button } from "@/components/button";
import { LoadMoreButton } from "@/components/load-more-button";
import { FilterChipRow } from "@/components/filter-chip-row";
import { FLOATING_CLEAR_SPACE, FLOATING_SEARCH_SPACE, FloatingSearchBar } from "@/components/floating-search-bar";
import { IconTile } from "@/components/icon";
import { ListGroup } from "@/components/list-group";
import { Section } from "@/components/section";
import { SkeletonRows } from "@/components/skeleton";
import { Text } from "@/components/text";
import { EventSheet } from "@/features/dashboard/components/event-sheet";
import { errorMessage } from "@/lib/api/client";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useTabBarInset, useTabBarScroll } from "@/lib/tab-bar-inset";
import {
  eventCodes,
  eventTitle,
  fetchEvents,
  parseRef,
  rangeKey,
  ranges,
  severities,
  severityKey,
  sourceKey,
  usePagedList,
  type DeviceEventItem,
  type RangeKey,
} from "@/lib/smartsafe";

import { EventRow } from "./components/event-row";
import { FilterSheet } from "./components/filter-sheet";
import { defaultFilters, groupByDay, isDefaultFilters, sheetFilterCount, type EventFilters } from "./event-filters";
import { dayLabel } from "./format";

// The API's maximum, so a busy day still leaves room for the days before it.
const PAGE_SIZE = 50;

// The event history from the server, newest first and grouped by day. Filters run on
// the server; "Load more" adds the next 50. Other tabs open it with ?ref=, ?code=, ?range=.
export function AlertsScreen() {
  const colors = useColors();
  const tabBarInset = useTabBarInset();
  const onTabScroll = useTabBarScroll();
  const t = useT();
  const { top } = useSafeAreaInsets();
  const params = useLocalSearchParams<{ ref?: string; code?: string; range?: string }>();
  const [filters, setFilters] = useState<EventFilters>(defaultFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<DeviceEventItem | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // A link from another tab replaces the filters once, then is cleared.
  const linkKey = params.ref || params.code || params.range ? `${params.ref}|${params.code}|${params.range}` : undefined;
  const [linked, setLinked] = useState<string | undefined>(undefined);
  if (linkKey !== linked) {
    setLinked(linkKey);
    if (linkKey) setFilters({
      ...defaultFilters,
      search: params.ref ? params.ref.slice(0, 20) : "",
      ...(params.code && (eventCodes as readonly string[]).includes(params.code) && { code: params.code }),
      ...(params.range && (ranges as string[]).includes(params.range)
        ? { range: params.range as RangeKey }
        : params.ref
          ? { range: "90d" as const }
          : {}),
    });
  }
  useEffect(() => {
    if (linkKey) router.setParams({ ref: undefined, code: undefined, range: undefined });
  }, [linkKey]);

  // The last reference that parsed; a half-typed one keeps the previous result.
  const parsed = parseRef(filters.search);
  const [ref, setRef] = useState("");
  useEffect(() => {
    if (parsed === undefined) return;
    const timer = setTimeout(() => setRef(parsed), 300);
    return () => clearTimeout(timer);
  }, [parsed]);

  const query = {
    range: filters.range,
    ...(filters.code !== "all" && { code: filters.code }),
    ...(filters.severity !== "all" && { severity: filters.severity }),
    ...(filters.source !== "all" && { source: filters.source }),
    ...(ref && { ref }),
  };
  const key = JSON.stringify(query);
  const list = usePagedList(async (cursor) => {
    const page = await fetchEvents({ ...query, limit: PAGE_SIZE, cursor });
    setNow(Date.now());
    return { items: page.events, next: page.next_cursor };
  }, key);
  const events = list.items;
  const groups = events ? groupByDay(events, now) : [];
  // New rows, such as the page Load more adds, rise in one after another.
  const entranceDelay = useStagger(events?.map((event) => event.id) ?? []);
  const filtered = !isDefaultFilters(filters);

  const update = (patch: Partial<EventFilters>) => setFilters((previous) => ({ ...previous, ...patch }));
  const clear = () => {
    setFilters(defaultFilters);
    setRef("");
  };

  // The sheet's filters in use, as tokens on the page that remove themselves.
  const active: ActiveFilter[] = [];
  if (filters.range !== defaultFilters.range) {
    active.push({ key: "range", label: t(rangeKey[filters.range]), onRemove: () => update({ range: defaultFilters.range }) });
  }
  if (filters.code !== "all") {
    active.push({ key: "code", label: eventTitle(filters.code, t), onRemove: () => update({ code: "all" }) });
  }
  if (filters.source !== "all") {
    active.push({ key: "source", label: t(sourceKey[filters.source]), onRemove: () => update({ source: "all" }) });
  }

  return (
    // The tab bar floats over the bottom, so the content is padded by it instead.
    <View
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.canvas, paddingTop: top }]}
    >
      <ScrollView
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
      >
        <View style={styles.inner}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {t("screen.alertsEvents")}
          </Text>

          {/* Search, the filter button and Clear filters float at the bottom; the chips stay up here as quick picks. */}
          <View style={styles.controls}>
            <FilterChipRow
              options={severities.map((severity) => ({ value: severity, label: t(severityKey[severity]) }))}
              selected={filters.severity}
              countLabel={(label, n) => t("alerts.chipA11y", { label, n })}
              onSelect={(severity) => update({ severity })}
            />
            {active.length > 0 ? (
              <View style={styles.inset}>
                <ActiveFilters filters={active} />
              </View>
            ) : null}
            <View style={[styles.inset, styles.summary]}>
              <Text accessibilityLiveRegion="polite" style={[styles.summaryText, { color: colors.textSecondary }]}>
                {events ? t("alerts.shown", { n: events.length }) : t("common.loading")}
              </Text>
            </View>
            {list.error ? (
              <Text style={[styles.inset, styles.hint, { color: colors.textSecondary }]}>{errorMessage(list.error)}</Text>
            ) : null}
          </View>

          {!events && !list.error ? (
            <View style={styles.inset}>
              <SkeletonRows count={6} />
            </View>
          ) : events && groups.length === 0 ? (
            <View style={styles.inset}>
              <View style={[styles.empty, { backgroundColor: colors.surface }]}>
                <IconTile name="search" tone="neutral" size={44} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("alerts.emptyTitle")}</Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>{t("alerts.emptySub")}</Text>
                {filtered ? (
                  <View style={styles.emptyAction}>
                    <Button variant="secondary" label={t("common.clearFilters")} onPress={clear} />
                  </View>
                ) : null}
              </View>
            </View>
          ) : (
            groups.map((group) => (
              <Section key={group.daysAgo} title={dayLabel(t, group)}>
                <View style={styles.inset}>
                  <ListGroup>
                    {group.events.map((event, index) => (
                      <Appear key={event.id} delay={entranceDelay(event.id)}>
                        <EventRow event={event} first={index === 0} onPress={() => setSelected(event)} />
                      </Appear>
                    ))}
                  </ListGroup>
                </View>
              </Section>
            ))
          )}

          {list.hasMore ? (
            <View style={styles.inset}>
              <LoadMoreButton loading={list.loadingMore} onPress={() => void list.loadMore()} />
            </View>
          ) : null}
        </View>
      </ScrollView>

      <FloatingSearchBar
        value={filters.search}
        placeholder={t("alerts.search")}
        hint={parsed === undefined ? t("search.refHint") : undefined}
        onChangeText={(search) => update({ search })}
        filterCount={sheetFilterCount(filters)}
        onOpenFilters={() => setFiltersOpen(true)}
        onClear={filtered ? clear : undefined}
      />
      <FilterSheet visible={filtersOpen} filters={filters} onChange={update} onClose={() => setFiltersOpen(false)} />
      <EventSheet event={selected} showOpenAlerts={false} onClose={() => setSelected(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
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
