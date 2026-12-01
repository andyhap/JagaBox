// Sample event log copied from the Alerts & Events design reference, matching the web
// demo data (apps/web/src/features/alerts/demoData.ts). No device or API sends events
// yet, so none of these rows happened. Event types and severities are illustrative UI
// categories, not the final event catalogue or alarm rules.
//
// Text fields hold message keys, translated where they are shown (`t.text`). A product
// name such as "MPU6050" is not a key, so it passes through as it is.

import type { IconName } from "@/components/icon";

export type EventSeverity = "critical" | "warning" | "info" | "success";

export type EventType = "access" | "lock" | "door" | "movement" | "camera" | "environment";

export type DemoLogEvent = {
  id: string;
  title: string;
  description: string;
  source: string;
  type: EventType;
  severity: EventSeverity;
  // ISO 8601 with an explicit offset; shown in WIB (UTC+7).
  occurredAt: string;
  // Whether the sample row refers to a photo. No evidence viewer exists yet.
  hasEvidence: boolean;
};

// Most urgent first: the order of the severity filter.
export const severities: EventSeverity[] = ["critical", "warning", "info", "success"];

export const eventTypes: EventType[] = [
  "access",
  "lock",
  "door",
  "movement",
  "camera",
  "environment",
];

// The glyph says what happened; the tile color says how serious it is.
export const typeIcon: Record<EventType, IconName> = {
  access: "rfid",
  lock: "lock",
  door: "door",
  movement: "movement",
  camera: "camera",
  environment: "temperature",
};

export const demoLogEvents: DemoLogEvent[] = [
  {
    id: "sample-01",
    title: "alerts.sample.rfidGranted",
    description: "alerts.sample.rfidGrantedDetail",
    source: "alerts.source.rfidReader",
    type: "access",
    severity: "success",
    occurredAt: "2026-10-14T21:14:09+07:00",
    hasEvidence: false,
  },
  {
    id: "sample-02",
    title: "alerts.sample.unlockSent",
    description: "alerts.sample.unlockSentDetail",
    source: "alerts.source.controller",
    type: "lock",
    severity: "info",
    occurredAt: "2026-10-14T21:14:12+07:00",
    hasEvidence: false,
  },
  {
    id: "sample-03",
    title: "alerts.sample.doorOpened",
    description: "alerts.sample.doorOpenedDetail",
    source: "demo.sensor.reedSwitch",
    type: "door",
    severity: "warning",
    occurredAt: "2026-10-14T21:15:02+07:00",
    hasEvidence: false,
  },
  {
    id: "sample-04",
    title: "alerts.sample.doorClosed",
    description: "alerts.sample.doorClosedDetail",
    source: "demo.sensor.reedSwitch",
    type: "door",
    severity: "success",
    occurredAt: "2026-10-14T21:16:41+07:00",
    hasEvidence: false,
  },
  {
    id: "sample-05",
    title: "alerts.sample.movement",
    description: "alerts.sample.movementDetail",
    source: "MPU6050",
    type: "movement",
    severity: "critical",
    occurredAt: "2026-10-15T08:42:12+07:00",
    hasEvidence: true,
  },
  {
    id: "sample-06",
    title: "alerts.sample.photoUploaded",
    description: "alerts.sample.photoUploadedDetail",
    source: "ESP32-CAM",
    type: "camera",
    severity: "info",
    occurredAt: "2026-10-15T08:42:16+07:00",
    hasEvidence: true,
  },
  {
    id: "sample-07",
    title: "alerts.sample.temperature",
    description: "alerts.sample.temperatureDetail",
    source: "SHT31",
    type: "environment",
    severity: "warning",
    occurredAt: "2026-10-15T09:12:05+07:00",
    hasEvidence: false,
  },
  {
    id: "sample-08",
    title: "alerts.sample.rfidDenied",
    description: "alerts.sample.rfidDeniedDetail",
    source: "alerts.source.rfidReader",
    type: "access",
    severity: "warning",
    occurredAt: "2026-10-15T10:28:42+07:00",
    hasEvidence: false,
  },
];
