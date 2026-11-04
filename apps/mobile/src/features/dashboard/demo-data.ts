// Static placeholders copied from the Dashboard design reference, matching the
// web demo data. None of these values come from a device or the API. Replace
// them with real API data once the backend contract exists; do not treat them
// as live telemetry or as alarm thresholds.
//
// The text fields hold message keys, translated where they are shown (`t.text`). A
// product name such as "RFID" is not a key, so it passes through as it is.

import type { IconName } from "@/components/icon";

export type DemoMetric = {
  id: string;
  icon: IconName;
  label: string;
  value: string;
  unit?: string;
  caption: string;
};

// Visual tone of the reference rows only; the real event/severity catalogue is TBD.
export type DemoEventTone = "critical" | "warning" | "info";

export type DemoEvent = {
  id: string;
  title: string;
  source: string;
  time: string;
  tone: DemoEventTone;
};

export type DemoSensor = {
  id: string;
  label: string;
  description: string;
  status: string;
};

export type DemoInventoryItem = {
  id: string;
  icon: IconName;
  name: string;
  description: string;
  status: string;
};

export const demoDevice = {
  name: "SmartSafe 01",
  kind: "demo.device.kind",
  status: "demo.device.offline",
  ownerInitial: "H",
};

export const demoMetrics: DemoMetric[] = [
  { id: "door", icon: "door", label: "demo.metric.door", value: "demo.metric.closed", caption: "demo.metric.doorCaption" },
  { id: "temperature", icon: "temperature", label: "demo.metric.temperature", value: "27.4", unit: "°C", caption: "demo.metric.temperatureCaption" },
  { id: "humidity", icon: "humidity", label: "demo.metric.humidity", value: "58", unit: "%", caption: "demo.metric.temperatureCaption" },
  { id: "movement", icon: "movement", label: "demo.metric.movement", value: "demo.metric.stable", caption: "demo.metric.movementCaption" },
];

export const demoEvents: DemoEvent[] = [
  {
    id: "demo-movement",
    title: "demo.event.movement",
    source: "demo.event.movementSource",
    time: "demo.event.today",
    tone: "critical",
  },
  {
    id: "demo-door",
    title: "demo.event.door",
    source: "demo.event.doorSource",
    time: "demo.event.today",
    tone: "warning",
  },
  {
    id: "demo-camera",
    title: "demo.event.camera",
    source: "demo.event.cameraSource",
    time: "demo.event.placeholder",
    tone: "info",
  },
];

// Laid out as: camera on top, then left and right of the safe, row by row.
export const demoCameraSensor: DemoSensor = {
  id: "cam",
  label: "ESP32-CAM",
  description: "demo.sensor.photoEvidence",
  status: "demo.sensor.notConnected",
};

export const demoSideSensors: DemoSensor[] = [
  { id: "rfid", label: "RFID", description: "demo.sensor.accessMethod", status: "demo.sensor.inDesign" },
  { id: "sht31", label: "SHT31", description: "demo.sensor.tempHumidity", status: "demo.sensor.demoValues" },
  { id: "reed", label: "demo.sensor.reedSwitch", description: "demo.sensor.doorState", status: "demo.sensor.demoStatus" },
  { id: "mpu6050", label: "MPU6050", description: "demo.sensor.motion", status: "demo.sensor.demoStatus" },
];

export const demoInventory: DemoInventoryItem[] = [
  { id: "rfid", icon: "rfid", name: "demo.inventory.rfid", description: "demo.sensor.accessMethod", status: "demo.sensor.inDesign" },
  { id: "reed", icon: "switch", name: "demo.sensor.reedSwitch", description: "demo.sensor.doorState", status: "demo.sensor.demoStatus" },
  { id: "mpu6050", icon: "movement", name: "MPU6050", description: "demo.sensor.motion", status: "demo.sensor.demoStatus" },
  { id: "sht31", icon: "temperature", name: "SHT31", description: "demo.sensor.tempHumidity", status: "demo.sensor.demoValues" },
  { id: "lock", icon: "lock", name: "Solenoid + buzzer", description: "demo.inventory.lockAlarm", status: "demo.inventory.notVerified" },
  { id: "indicators", icon: "display", name: "LED RGB + TFT", description: "demo.inventory.indicators", status: "demo.inventory.notVerified" },
];
