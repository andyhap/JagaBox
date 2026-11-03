// Static placeholders copied from the Dashboard design reference, matching the
// web demo data. None of these values come from a device or the API. Replace
// them with real API data once the backend contract exists; do not treat them
// as live telemetry or as alarm thresholds.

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
  kind: "Demo device",
  status: "Offline",
  ownerInitial: "H",
};

export const demoMetrics: DemoMetric[] = [
  { id: "door", icon: "door", label: "Door status", value: "Closed", caption: "Demo state · Reed switch" },
  { id: "temperature", icon: "temperature", label: "Temperature", value: "27.4", unit: "°C", caption: "Demo value · SHT31" },
  { id: "humidity", icon: "humidity", label: "Humidity", value: "58", unit: "%", caption: "Demo value · SHT31" },
  { id: "movement", icon: "movement", label: "Movement", value: "Stable", caption: "Demo state · MPU6050" },
];

export const demoEvents: DemoEvent[] = [
  {
    id: "demo-movement",
    title: "Unexpected movement detected",
    source: "MPU6050 · illustrative event",
    time: "Today · demo data",
    tone: "critical",
  },
  {
    id: "demo-door",
    title: "Door state changed",
    source: "Reed switch · illustrative event",
    time: "Today · demo data",
    tone: "warning",
  },
  {
    id: "demo-camera",
    title: "Camera evidence unavailable",
    source: "ESP32-CAM · not connected",
    time: "Preview placeholder",
    tone: "info",
  },
];

// Laid out as: camera on top, then left and right of the safe, row by row.
export const demoCameraSensor: DemoSensor = {
  id: "cam",
  label: "ESP32-CAM",
  description: "Photo evidence",
  status: "Not connected",
};

export const demoSideSensors: DemoSensor[] = [
  { id: "rfid", label: "RFID", description: "Access method", status: "Available in design" },
  { id: "sht31", label: "SHT31", description: "Temperature + humidity", status: "Demo values" },
  { id: "reed", label: "Reed switch", description: "Door state", status: "Demo status" },
  { id: "mpu6050", label: "MPU6050", description: "Motion / shock", status: "Demo status" },
];

export const demoInventory: DemoInventoryItem[] = [
  { id: "rfid", icon: "rfid", name: "RFID reader", description: "Access method", status: "Available in design" },
  { id: "reed", icon: "switch", name: "Reed switch", description: "Door state", status: "Demo status" },
  { id: "mpu6050", icon: "movement", name: "MPU6050", description: "Motion / shock", status: "Demo status" },
  { id: "sht31", icon: "temperature", name: "SHT31", description: "Temperature + humidity", status: "Demo values" },
  { id: "lock", icon: "lock", name: "Solenoid + buzzer", description: "Lock / local alarm", status: "Status not verified" },
  { id: "indicators", icon: "display", name: "LED RGB + TFT", description: "Local indicators", status: "Status not verified" },
];
