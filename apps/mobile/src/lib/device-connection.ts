import { useIsFocused } from "expo-router";
import { useEffect, useEffectEvent, useState } from "react";

import { apiRequest } from "./api/client";
import { formatWibDateTime } from "./dates";
import type { Translate } from "./i18n";
import { SETTLE_MS } from "./smartsafe";

// GET /api/v1/settings/device-connection (docs/system-design/api-contracts.md, section 8.1),
// open to Master and Member. Only the fields the app shows are typed.

const POLL_INTERVAL_MS = 15_000;
// Telemetry arrives every 60 s; older than this reads as Stale, as on the web.
const STALE_TELEMETRY_MS = 3 * 60 * 1000;

export const deviceKinds = ["esp32", "esp32_cam"] as const;
export type DeviceKind = (typeof deviceKinds)[number];
export type DeviceState = "unknown" | "not_registered" | "not_connected" | "offline" | "online";

export type DeviceConnection = {
  smart_safe: { device_id: string; registration_status: "active" | "inactive" } | null;
  components: {
    kind: DeviceKind;
    status: "not_connected" | "offline" | "online";
    last_seen_at: string | null;
    firmware_version: string | null;
    rssi_dbm: number | null;
  }[];
  diagnostics: {
    last_telemetry_at: string | null;
    sensors_reporting: boolean | null;
    device_clock_synced: boolean | null;
    last_photo_at: string | null;
    last_photo_failed_at: string | null;
    pin_in_sync: boolean | null;
  };
  // Master only: the API leaves both out of a Member's answer.
  provisioning?: { kind: DeviceKind; key_configured: boolean; key_created_at: string | null }[];
  safe_pin?: {
    status: "not_set" | "pending" | "applied";
    set_at: string | null;
    applied_at: string | null;
  };
  // When the app got this answer, not from the API.
  loadedAt: number;
};

export const boardName = (kind: DeviceKind, t: Translate) =>
  kind === "esp32" ? t("mon.board.controller") : "ESP32-CAM";

/**
 * Polls while the screen is focused, and at once when `version` changes. Null until the
 * first answer and after a failed one.
 */
export function useDeviceConnection(version = 0) {
  const focused = useIsFocused();
  const [connection, setConnection] = useState<DeviceConnection | null>(null);

  const firstDelay = useEffectEvent(() => (connection === null ? 0 : SETTLE_MS));

  useEffect(() => {
    if (!focused) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      // A failed request reads as Unknown: an old Online must not outlive the connection.
      const next = await apiRequest<DeviceConnection>("GET", "/settings/device-connection").catch(
        () => null,
      );
      if (!active) return;
      setConnection(next && { ...next, loadedAt: Date.now() });
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    }

    // Asks at once the first time; later, waits out the tab switch so the answer does not
    // redraw the screen mid-transition.
    timer = setTimeout(poll, firstDelay());
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [focused, version]);

  return connection;
}

export function deviceStatus(connection: DeviceConnection | null, kind: DeviceKind, t: Translate) {
  const board = connection?.components.find((item) => item.kind === kind);
  const state: DeviceState = !connection
    ? "unknown"
    : !connection.smart_safe
      ? "not_registered"
      : (board?.status ?? "not_connected");
  // The API keeps the last values of a board whose key was revoked; they are not shown.
  const shown = state === "not_connected" ? undefined : board;
  const firmware = shown?.firmware_version?.replace(/^v/i, "");
  return {
    name: connection?.smart_safe?.device_id ?? "SmartSafe",
    state,
    label: t(`mon.state.${state}`),
    lastSeen: shown?.last_seen_at ? formatWibDateTime(t, shown.last_seen_at) : "—",
    firmware: firmware ? `v${firmware}` : "—",
    rssi: shown?.rssi_dbm != null ? `${shown.rssi_dbm} dBm` : "—",
    icon: state === "online" ? "online" : "offline",
  } as const;
}

/**
 * How much of the safe is connected, over both boards. Partial names the boards that are
 * missing, so one online board never reads as the whole safe being online.
 */
export function connectionStage(connection: DeviceConnection | null, t: Translate) {
  const boards = deviceKinds.map((kind) => ({
    kind,
    boardName: boardName(kind, t),
    ...deviceStatus(connection, kind, t),
  }));
  const online = boards.filter((board) => board.state === "online");
  const missing = boards.filter((board) => board.state !== "online");
  const registered = Boolean(connection?.smart_safe);
  const stage: DeviceState | "partial" = !registered
    ? boards[0].state
    : missing.length === 0
      ? "online"
      : online.length > 0
        ? "partial"
        : missing.some((board) => board.state === "offline")
          ? "offline"
          : "not_connected";
  const count = t("stage.count", { n: online.length, total: boards.length });

  return {
    stage,
    boards,
    label: stage === "partial" ? t("stage.partial") : t(`mon.state.${stage}`),
    count: registered ? count : null,
    missing:
      stage === "partial"
        ? missing.map((board) => `${board.boardName}: ${board.label}`).join(" · ")
        : null,
    // Changes whenever an online board is heard from again.
    heartbeat: online.map((board) => board.lastSeen).join("|"),
  };
}

/** The health checks of the web's Device Diagnostics, with its rules. Never sensor values. */
export function diagnosticChecks({ diagnostics: d, loadedAt }: DeviceConnection, t: Translate) {
  const telemetryAt = d.last_telemetry_at;
  const stale = telemetryAt && loadedAt - Date.parse(telemetryAt) > STALE_TELEMETRY_MS;
  // The newer of the last photo and the last failure decides; a tie counts as a failure.
  const failed = (d.last_photo_failed_at ?? "") >= (d.last_photo_at ?? "");
  const photoAt = failed ? d.last_photo_failed_at : d.last_photo_at;
  const flag = (value: boolean | null, no: "warning" | "invalid") =>
    value === null ? "noData" : value ? "ok" : no;

  return [
    { id: "telemetry", result: !telemetryAt ? "noData" : stale ? "warning" : "ok", at: telemetryAt },
    { id: "sensors", result: flag(d.sensors_reporting, "invalid") },
    { id: "clock", result: flag(d.device_clock_synced, "warning") },
    { id: "pin", result: flag(d.pin_in_sync, "warning") },
    { id: "photo", result: !photoAt ? "noData" : failed ? "warning" : "ok", at: photoAt },
  ].map(({ id, result, at }) => ({
    id,
    name: t.text(`device.${id}`),
    state: result === "invalid" ? ("noData" as const) : (result as "ok" | "warning" | "noData"),
    detail: t.text(`device.${id}.${result}`, { time: at ? formatWibDateTime(t, at) : "" }),
  }));
}
