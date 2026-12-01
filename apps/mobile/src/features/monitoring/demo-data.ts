// Static placeholders copied from the Monitoring design reference, matching the web
// demo data. No telemetry, heartbeat, history query, or actuator feedback exists yet,
// so none of these values come from a device or the API. Do not treat them as live
// data or as alarm thresholds.
//
// Text fields hold message keys, translated where they are shown (`t.text`). A product
// name such as "ESP32-CAM" is not a key, so it passes through as it is.

import type { IconName } from "@/components/icon";

export type SensorState = "normal" | "unknown";

export type DemoTrend = {
  id: "temperature" | "humidity";
  label: string;
  unit: string;
  // The unit beside the axis extremes, kept short so the labels fit the gutter.
  axisUnit: string;
  decimals: number;
  // Ten evenly spaced illustrative samples across the last 24 hours.
  values: number[];
};

export type DemoRow = {
  id: string;
  icon: IconName;
  name: string;
  detail: string;
};

export type DemoReading = DemoRow & {
  value: string;
  unit?: string;
  state: SensorState;
};

export type DemoBoard = DemoRow & { state: SensorState };

export type DemoActuator = DemoRow & { status: string };

export const demoTrends: DemoTrend[] = [
  {
    id: "temperature",
    label: "demo.metric.temperature",
    unit: "°C",
    axisUnit: "°",
    decimals: 1,
    values: [25.2, 24.1, 26.6, 25.7, 27.5, 24.8, 26.0, 28.6, 26.9, 27.4],
  },
  {
    id: "humidity",
    label: "demo.metric.humidity",
    unit: "%",
    axisUnit: "%",
    decimals: 0,
    values: [48, 52.6, 50.2, 59.1, 56.9, 62.8, 59.7, 64, 61.5, 58],
  },
];

export const demoReadings: DemoReading[] = [
  { id: "sht31-temperature", icon: "temperature", name: "mon.reading.temperature", detail: "mon.reading.temperatureDetail", value: "27.4", unit: "°C", state: "normal" },
  { id: "sht31-humidity", icon: "humidity", name: "mon.reading.humidity", detail: "mon.reading.humidityDetail", value: "58", unit: "%", state: "normal" },
  { id: "reed", icon: "door", name: "demo.sensor.reedSwitch", detail: "mon.reading.doorDetail", value: "demo.metric.closed", state: "unknown" },
  { id: "mpu6050", icon: "movement", name: "MPU6050", detail: "demo.sensor.motion", value: "demo.metric.stable", state: "unknown" },
];

// Unknown until a valid heartbeat arrives; opening the page proves nothing.
export const demoBoards: DemoBoard[] = [
  { id: "esp32", icon: "components", name: "mon.board.controller", detail: "mon.board.controllerDetail", state: "unknown" },
  { id: "esp32-cam", icon: "camera", name: "ESP32-CAM", detail: "mon.board.cameraDetail", state: "unknown" },
];

// Reported command state only: no physical lock feedback exists.
export const demoActuators: DemoActuator[] = [
  { id: "solenoid", icon: "lock", name: "mon.actuator.solenoid", detail: "mon.actuator.solenoidDetail", status: "mon.state.unknown" },
  { id: "buzzer", icon: "speaker", name: "Buzzer", detail: "mon.actuator.buzzerDetail", status: "mon.status.idle" },
  { id: "led", icon: "lightbulb", name: "mon.actuator.led", detail: "mon.actuator.ledDetail", status: "mon.status.configured" },
  { id: "tft", icon: "display", name: "mon.actuator.tft", detail: "mon.actuator.tftDetail", status: "mon.state.unknown" },
];

export function formatSample(trend: DemoTrend, value: number) {
  return value.toFixed(trend.decimals);
}

// The samples are evenly spaced over the day, so the last one sits at 24:00.
export function sampleTime(index: number, count: number) {
  const minutes = Math.round((index * 24 * 60) / (count - 1));
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}
