import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";

import { apiOrigin, apiRequest, currentAuthToken } from "./api/client";
import type { DeviceKind } from "./device-connection";
import type { MessageKey, Translate } from "./i18n";

// The dashboard read routes (docs/system-design/api-contracts.md, section 3),
// used by the four tabs. Mobile counterpart of
// apps/web/src/lib/api/endpoints.ts and apps/web/src/lib/deviceData.ts.

export type EventSeverity = "info" | "warning" | "critical";
export type EventSource = "esp32" | "esp32_cam" | "server";
export type AlarmReason = "door_forced" | "shock" | "access_failed";
export type RangeKey = "24h" | "7d" | "30d" | "90d";

export type Telemetry = {
  received_at: string;
  occurred_at: string | null;
  temperature_c: number | null;
  humidity_pct: number | null;
  door: "open" | "closed";
  lock: "locked" | "unlocked";
  stale: boolean;
};

/** The SmartSafe a row came from; `deregistered` marks history of an old one. */
export type SafeOrigin = { device_id: string; deregistered: boolean };

export type DeviceEventItem = {
  id: string;
  ref: string;
  code: string;
  severity: EventSeverity;
  source: EventSource;
  payload: { method?: "rfid" | "pin"; peak_g?: number } | null;
  occurred_at: string | null;
  received_at: string;
  evidence: { id: string; ref: string }[];
  smart_safe: SafeOrigin;
};

export type EvidenceItem = {
  id: string;
  ref: string;
  reason: AlarmReason;
  event: { id: string; ref: string; code: string; severity: EventSeverity } | null;
  captured_at: string | null;
  received_at: string;
  width: number;
  height: number;
  byte_size: number;
  file_url: string;
  smart_safe: SafeOrigin;
};

export type Overview = {
  smart_safe: { device_id: string; registration_status: "active" | "inactive" } | null;
  components: { kind: DeviceKind; status: "not_connected" | "offline" | "online"; last_seen_at: string | null }[];
  telemetry: Telemetry | null;
  recent_events: DeviceEventItem[];
  last_24h: { events: Record<EventSeverity, number>; photos: number; upload_failures: number };
  latest_evidence: EvidenceItem | null;
};

export type TrendStats = { avg: number | null; min: number | null; max: number | null };
export type TelemetryTrend = {
  since: string;
  until: string;
  bucket_s: number;
  points: { at: string; samples: number; temperature_c: TrendStats; humidity_pct: TrendStats }[];
};

type Page<K extends string, T> = { since: string; next_cursor: string | null } & Record<K, T[]>;
export type EventPage = Page<"events", DeviceEventItem>;
export type EvidencePage = Page<"evidence", EvidenceItem> & {
  summary: { photos: number; linked: number; upload_failures_24h: number };
};

function queryString(query: Record<string, string | number | undefined>) {
  return Object.entries(query)
    .filter((entry): entry is [string, string | number] => entry[1] !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");
}

export const fetchOverview = () => apiRequest<Overview>("GET", "/smartsafe/overview");
export const fetchTrend = () => apiRequest<TelemetryTrend>("GET", "/smartsafe/telemetry/trend");
export const fetchEvents = (query: Record<string, string | number | undefined>) =>
  apiRequest<EventPage>("GET", `/smartsafe/events?${queryString(query)}`);
export const fetchEvidence = (query: Record<string, string | number | undefined>) =>
  apiRequest<EvidencePage>("GET", `/smartsafe/evidence?${queryString(query)}`);
export const deleteEvidence = (id: string) =>
  apiRequest<void>("DELETE", `/smartsafe/evidence/${encodeURIComponent(id)}`);

/**
 * The photo for <Image>: the file route with the session token, never cached by the app.
 * Null when the API address is not set, or the path does not stay on the API's own host,
 * so the token never goes anywhere else. Called while rendering, so it must not throw.
 */
export function photoSource(item: EvidenceItem) {
  if (!item.file_url.startsWith("/") || item.file_url.startsWith("//")) return null;
  let origin: string;
  try {
    origin = apiOrigin();
  } catch {
    return null;
  }
  const token = currentAuthToken();
  return {
    uri: `${origin}${item.file_url}`,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  };
}

// Polling

export const LIVE_POLL_MS = 15_000;
// How long a screen that just gained focus waits before its first request.
export const SETTLE_MS = 250;

/**
 * Loads now and every `intervalMs` while the tab is focused. A failed request keeps the last
 * answer and sets `error`. `key` names the inputs; a new key loads at once.
 */
export function useLivePoll<T>(load: () => Promise<T>, key: string, intervalMs = LIVE_POLL_MS) {
  const focused = useIsFocused();
  const [state, setState] = useState<{ key: string; data: T | null; error: unknown }>({
    key,
    data: null,
    error: null,
  });
  const [round, setRound] = useState(0);
  const request = useEffectEvent(load);
  // A screen with nothing to show asks at once; one that already shows data waits out the
  // tab switch, so the refresh does not redraw it mid-transition.
  const firstDelay = useEffectEvent(() => (state.data === null || state.key !== key ? 0 : SETTLE_MS));

  useEffect(() => {
    if (!focused) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      request()
        .then((data) => active && setState({ key, data, error: null }))
        .catch((error: unknown) => active && setState((previous) => ({ ...previous, key, error })))
        .finally(() => {
          if (active && intervalMs > 0) timer = setTimeout(tick, intervalMs);
        });
    };
    timer = setTimeout(tick, firstDelay());
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [focused, key, intervalMs, round]);

  const fresh = state.key === key;
  return {
    data: state.data,
    error: fresh ? state.error : null,
    loading: !fresh || (state.data === null && state.error === null),
    reload: useCallback(() => setRound((value) => value + 1), []),
  };
}

/**
 * A server list with "Load more". The first page refreshes every 15 s while
 * only it is shown; once more pages are loaded, the list stays as it is until the filters change.
 */
export function usePagedList<T extends { id: string }>(
  load: (cursor: string | undefined) => Promise<{ items: T[]; next: string | null }>,
  key: string,
) {
  const first = useLivePoll(() => load(undefined), key);
  const [more, setMore] = useState<{ key: string; items: T[]; next: string | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  const extra = more?.key === key ? more : null;
  const firstItems = first.data?.items ?? [];
  const items = extra ? [...firstItems, ...extra.items.filter((item) => !firstItems.some((x) => x.id === item.id))] : firstItems;
  const next = extra ? extra.next : (first.data?.next ?? null);

  async function loadMore() {
    if (!next || loadingMore) return;
    const requestKey = key;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await load(next);
      if (keyRef.current !== requestKey) return;
      setMore((current) => ({
        key: requestKey,
        items: [...(current?.key === requestKey ? current.items : []), ...page.items],
        next: page.next,
      }));
    } catch (error) {
      if (keyRef.current === requestKey) setMoreError(error);
    } finally {
      setLoadingMore(false);
    }
  }

  return {
    items: first.loading ? null : items,
    hasMore: next !== null,
    loadingMore,
    error: first.error ?? moreError,
    loadMore,
    reload: () => {
      setMore(null);
      first.reload();
    },
  };
}

// Display rules

export const eventCodes = [
  "access.granted",
  "access.denied",
  "alarm.access_failed",
  "alarm.door_forced",
  "alarm.shock",
  "alarm.cleared",
  "door.opened",
  "door.closed",
  "device.offline",
  "device.online",
  "environment.temperature_high",
  "environment.humidity_high",
  "camera.upload_failed",
] as const;

export function eventTitle(code: string, t: Translate) {
  return (eventCodes as readonly string[]).includes(code)
    ? t(`event.${code}` as MessageKey)
    : t("event.unknown", { code });
}

export const severities: EventSeverity[] = ["critical", "warning", "info"];
export const severityKey: Record<EventSeverity, MessageKey> = {
  critical: "tone.critical",
  warning: "tone.warning",
  info: "tone.info",
};

export const eventSources: EventSource[] = ["esp32", "esp32_cam", "server"];
export const sourceKey: Record<EventSource, MessageKey> = {
  esp32: "mon.board.controller",
  esp32_cam: "source.camera",
  server: "source.server",
};

export const reasons: AlarmReason[] = ["door_forced", "shock", "access_failed"];
export const reasonKey: Record<AlarmReason, MessageKey> = {
  door_forced: "reason.door_forced",
  shock: "reason.shock",
  access_failed: "reason.access_failed",
};

export const ranges: RangeKey[] = ["24h", "7d", "30d", "90d"];
export const rangeKey: Record<RangeKey, MessageKey> = {
  "24h": "date.range.24h",
  "7d": "date.range.7d",
  "30d": "date.range.30d",
  "90d": "date.range.90d",
};

/** Source, access method, and shock peak: the detail line under an event title. */
export function eventDetail(event: DeviceEventItem, t: Translate) {
  const parts = [t(sourceKey[event.source])];
  if (event.payload?.method) parts.push(t(event.payload.method === "rfid" ? "event.method.rfid" : "event.method.pin"));
  if (typeof event.payload?.peak_g === "number") parts.push(t("event.peak", { g: event.payload.peak_g.toFixed(1) }));
  const old = oldSafeLabel(event.smart_safe, t);
  if (old) parts.push(old);
  return parts.join(" · ");
}

/** "JB-SAFE-0001 (old safe)" for a row of a deregistered SmartSafe; null for the registered one. */
export function oldSafeLabel(origin: SafeOrigin, t: Translate) {
  return origin.deregistered ? t("origin.oldSafe", { id: origin.device_id }) : null;
}

/** The device time when the board's clock was synced, otherwise the server's receive time. */
export const eventTime = (event: DeviceEventItem) => event.occurred_at ?? event.received_at;

export const eventRef = (ref: string) => `EVT-${ref.toUpperCase()}`;
export const evidenceRef = (ref: string) => `EV-${ref.toUpperCase()}`;

/** "EVT-3f9a" → "3f9a"; '' for no filter; undefined when not 4 to 8 hex characters. */
export function parseRef(input: string): string | undefined {
  const value = input.trim().replace(/^(evt|ev)-?/i, "");
  if (value === "") return "";
  return /^[0-9a-f]{4,8}$/i.test(value) ? value.toLowerCase() : undefined;
}

export type LiveState = "unknown" | "not_registered" | "not_connected" | "offline" | "stale" | "online";

export function liveState(overview: Overview | null): LiveState {
  if (!overview) return "unknown";
  if (!overview.smart_safe) return "not_registered";
  const status = overview.components.find((item) => item.kind === "esp32")?.status ?? "not_connected";
  if (status === "online") return !overview.telemetry || overview.telemetry.stale ? "stale" : "online";
  return status;
}

/** True when the values shown are not current: Stale, Offline, Not connected, or none yet. */
export function readingsAreOld(overview: Overview | null) {
  const state = liveState(overview);
  return !overview?.telemetry || overview.telemetry.stale || state === "offline" || state === "not_connected";
}
