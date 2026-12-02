// The 24-hour trend from GET /api/v1/smartsafe/telemetry/trend: 5-minute averages (JB-018).
// Buckets without a valid value are left out, so a gap in the data joins its two sides.

import { wibParts } from "@/lib/dates";
import type { TelemetryTrend } from "@/lib/smartsafe";

export type SensorState = "normal" | "stale" | "unknown";

export type Trend = {
  id: "temperature" | "humidity";
  label: string;
  unit: string;
  // The unit beside the axis extremes, kept short so the labels fit the gutter.
  axisUnit: string;
  decimals: number;
  values: number[];
  // The bucket start of each value, ISO.
  times: string[];
  // WIB clock times at the start, middle, and end of the 24 hours.
  axis: [string, string, string];
};

export function trendsFrom(trend: TelemetryTrend): Trend[] {
  const since = Date.parse(trend.since);
  const until = Date.parse(trend.until);
  const axis: Trend["axis"] = [since, (since + until) / 2, until].map((time) => wibParts(time).time) as Trend["axis"];
  const build = (
    id: Trend["id"],
    label: string,
    unit: string,
    axisUnit: string,
    decimals: number,
    pick: (point: TelemetryTrend["points"][number]) => number | null,
  ): Trend => {
    const points = trend.points.flatMap((point) => {
      const value = pick(point);
      return value === null ? [] : [{ at: point.at, value }];
    });
    return { id, label, unit, axisUnit, decimals, values: points.map((p) => p.value), times: points.map((p) => p.at), axis };
  };
  return [
    build("temperature", "metric.temperature", "°C", "°", 1, (point) => point.temperature_c.avg),
    build("humidity", "metric.humidity", "%", "%", 0, (point) => point.humidity_pct.avg),
  ];
}

export function formatSample(trend: Trend, value: number) {
  return value.toFixed(trend.decimals);
}

/** The WIB clock time of a sample. */
export function sampleTime(trend: Trend, index: number) {
  const at = trend.times[index];
  return at ? wibParts(at).time : "";
}
