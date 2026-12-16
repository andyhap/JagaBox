// What the device reports for each part of the safe. Only the
// reed switch, SHT31, and the software lock come in telemetry; RFID and the MPU6050 report
// through events; the buzzer, LEDs, and display are not reported.

import type { IconName } from "@/components/icon";
import { deviceStatus, type DeviceConnection, type DeviceState } from "@/lib/device-connection";
import type { Translate } from "@/lib/i18n";
import { readingsAreOld, type Overview } from "@/lib/smartsafe";

export type Sensor = { id: string; label: string; description: string; status: string };
// Where the server hears about a part: in telemetry, through events, or not at all.
export type InventoryGroup = "telemetry" | "events" | "local";
export type InventoryItem = Sensor & { icon: IconName; group: InventoryGroup };

function statuses(overview: Overview | null, t: Translate) {
  const telemetry = overview?.telemetry ?? null;
  const noData = t("state.noData");
  // A door or lock state kept from before the board went quiet must not read as current.
  const old = readingsAreOld(overview);
  const reading = (value: string) => (old ? `${value} · ${t("mon.state.stale")}` : value);
  return {
    rfid: t("inv.viaEvents"),
    reed: telemetry ? reading(t(telemetry.door === "open" ? "metric.open" : "metric.closed")) : noData,
    mpu: t("inv.alarmOnly"),
    sht: !telemetry
      ? noData
      : telemetry.temperature_c === null || telemetry.humidity_pct === null
        ? t("metric.noValid")
        : old
          ? t("mon.state.stale")
          : t("inv.reporting"),
    lock: telemetry ? reading(t(telemetry.lock === "locked" ? "metric.locked" : "metric.unlocked")) : noData,
    notReported: t("inv.notReported"),
  };
}

export type MapState = DeviceState | "stale" | "noData";
export type MapSensor = Sensor & { state: MapState; stateLabel: string };

// Laid out as: camera on top, then the controller, then its sensors, row by row. Only the
// boards have a connection. RFID and the MPU6050 report nothing that could be checked, so
// they follow the controller; the SHT31 and the reed switch also need fresh telemetry.
export function mapSensors(
  overview: Overview | null,
  connection: DeviceConnection | null,
  t: Translate,
) {
  const s = statuses(overview, t);
  const controller = deviceStatus(connection, "esp32", t).state;
  const camera = deviceStatus(connection, "esp32_cam", t).state;
  const telemetry = overview?.telemetry;
  const measured = (valid: boolean): MapState =>
    controller !== "online" ? controller : !telemetry || !valid ? "noData" : telemetry.stale ? "stale" : "online";
  const sensor = (
    id: string,
    label: string,
    description: string,
    state: MapState,
    status: string,
  ): MapSensor => {
    const stateLabel = t(state === "noData" ? "state.noData" : `mon.state.${state}`);
    // The last values kept while a board is away must not read as current.
    return { id, label, description, state, stateLabel, status: state === "online" ? status : stateLabel };
  };

  return {
    camera: sensor("cam", "ESP32-CAM", "sensor.photoEvidence", camera, t(`mon.state.${camera}`)),
    sides: [
      sensor("esp32", "mon.board.controller", "map.controller", controller, t(`mon.state.${controller}`)),
      sensor("rfid", "RFID", "sensor.accessMethod", controller, s.rfid),
      sensor(
        "sht31",
        "SHT31",
        "sensor.tempHumidity",
        measured(telemetry?.temperature_c != null && telemetry.humidity_pct != null),
        s.sht,
      ),
      sensor("reed", "sensor.reedSwitch", "sensor.doorState", measured(true), s.reed),
      sensor("mpu6050", "MPU6050", "sensor.motion", controller, s.mpu),
    ],
  };
}

export function inventoryItems(overview: Overview | null, t: Translate): InventoryItem[] {
  const s = statuses(overview, t);
  return [
    { id: "reed", group: "telemetry", icon: "switch", label: "sensor.reedSwitch", description: "sensor.doorState", status: s.reed },
    { id: "sht31", group: "telemetry", icon: "temperature", label: "SHT31", description: "sensor.tempHumidity", status: s.sht },
    { id: "lock", group: "telemetry", icon: "lock", label: "Solenoid + buzzer", description: "sensor.lockAlarm", status: s.lock },
    { id: "rfid", group: "events", icon: "rfid", label: "sensor.rfid", description: "sensor.accessMethod", status: s.rfid },
    { id: "mpu6050", group: "events", icon: "movement", label: "MPU6050", description: "sensor.motion", status: s.mpu },
    { id: "indicators", group: "local", icon: "display", label: "LED RGB + TFT", description: "sensor.indicators", status: s.notReported },
  ];
}
