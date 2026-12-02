// What the device reports for each part of the safe (JB-022, decisions in JB-009). Only the
// reed switch, SHT31, and the software lock come in telemetry; RFID and the MPU6050 report
// through events; the buzzer, LEDs, and display are not reported.

import type { IconName } from "@/components/icon";
import type { Translate } from "@/lib/i18n";
import type { Overview } from "@/lib/smartsafe";

export type Sensor = { id: string; label: string; description: string; status: string };
export type InventoryItem = Sensor & { icon: IconName };

function statuses(overview: Overview | null, t: Translate) {
  const telemetry = overview?.telemetry ?? null;
  const noData = t("state.noData");
  const camera = overview?.components.find((item) => item.kind === "esp32_cam")?.status ?? "not_connected";
  return {
    camera: overview ? t(`mon.state.${camera}`) : t("mon.state.unknown"),
    rfid: t("inv.viaEvents"),
    reed: telemetry ? t(telemetry.door === "open" ? "metric.open" : "metric.closed") : noData,
    mpu: t("inv.alarmOnly"),
    sht: !telemetry
      ? noData
      : telemetry.temperature_c === null || telemetry.humidity_pct === null
        ? t("metric.noValid")
        : t("inv.reporting"),
    lock: telemetry ? t(telemetry.lock === "locked" ? "metric.locked" : "metric.unlocked") : noData,
    notReported: t("inv.notReported"),
  };
}

// Laid out as: camera on top, then left and right of the safe, row by row.
export function mapSensors(overview: Overview | null, t: Translate) {
  const s = statuses(overview, t);
  const camera: Sensor = { id: "cam", label: "ESP32-CAM", description: "sensor.photoEvidence", status: s.camera };
  const sides: Sensor[] = [
    { id: "rfid", label: "RFID", description: "sensor.accessMethod", status: s.rfid },
    { id: "sht31", label: "SHT31", description: "sensor.tempHumidity", status: s.sht },
    { id: "reed", label: "sensor.reedSwitch", description: "sensor.doorState", status: s.reed },
    { id: "mpu6050", label: "MPU6050", description: "sensor.motion", status: s.mpu },
  ];
  return { camera, sides };
}

export function inventoryItems(overview: Overview | null, t: Translate): InventoryItem[] {
  const s = statuses(overview, t);
  return [
    { id: "rfid", icon: "rfid", label: "sensor.rfid", description: "sensor.accessMethod", status: s.rfid },
    { id: "reed", icon: "switch", label: "sensor.reedSwitch", description: "sensor.doorState", status: s.reed },
    { id: "mpu6050", icon: "movement", label: "MPU6050", description: "sensor.motion", status: s.mpu },
    { id: "sht31", icon: "temperature", label: "SHT31", description: "sensor.tempHumidity", status: s.sht },
    { id: "lock", icon: "lock", label: "Solenoid + buzzer", description: "sensor.lockAlarm", status: s.lock },
    { id: "indicators", icon: "display", label: "LED RGB + TFT", description: "sensor.indicators", status: s.notReported },
  ];
}
