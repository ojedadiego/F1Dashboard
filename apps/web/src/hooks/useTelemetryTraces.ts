import { useMemo } from "react";
import { useTelemetryStore } from "@/stores/telemetry";
import type { TelemetryTrace } from "@f1-dashboard/types";

function euclidean(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

// Build a distance-aligned telemetry trace by joining car_data and location
// by nearest timestamp. Returns points sorted by track distance.
export function useTelemetryTraces(
  driverA: number | null,
  driverB: number | null
): { traceA: TelemetryTrace | null; traceB: TelemetryTrace | null } {
  const carData = useTelemetryStore((s) => s.carData);
  const location = useTelemetryStore((s) => s.location);

  const traceA = useMemo(
    () => (driverA != null ? buildTrace(driverA, carData, location) : null),
    [driverA, carData, location]
  );
  const traceB = useMemo(
    () => (driverB != null ? buildTrace(driverB, carData, location) : null),
    [driverB, carData, location]
  );

  return { traceA, traceB };
}

function buildTrace(
  driverNumber: number,
  carData: Map<number, import("@f1-dashboard/types").CarDataPoint[]>,
  location: Map<number, import("@f1-dashboard/types").LocationPoint[]>
): TelemetryTrace | null {
  const cdPoints = carData.get(driverNumber);
  const locPoints = location.get(driverNumber);
  if (!cdPoints || cdPoints.length === 0 || !locPoints || locPoints.length === 0) return null;

  // Build timestamp→index maps for fast nearest lookup
  const locTimes = locPoints.map((p) => new Date(p.date).getTime());

  // Compute cumulative distance from location points
  const cumDist: number[] = [0];
  for (let i = 1; i < locPoints.length; i++) {
    const prev = locPoints[i - 1]!;
    const curr = locPoints[i]!;
    cumDist.push(cumDist[i - 1]! + euclidean(prev.x, prev.y, curr.x, curr.y));
  }

  // For each car_data point, find the nearest location point and get its distance
  const result: TelemetryTrace["points"] = [];

  for (const cd of cdPoints) {
    const cdTime = new Date(cd.date).getTime();

    // Binary search for nearest location timestamp
    let lo = 0, hi = locTimes.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (locTimes[mid]! < cdTime) lo = mid + 1;
      else hi = mid;
    }
    // Check both lo and lo-1 for nearest
    const idx =
      lo > 0 && Math.abs(locTimes[lo - 1]! - cdTime) < Math.abs(locTimes[lo]! - cdTime)
        ? lo - 1
        : lo;

    result.push({
      distance: cumDist[idx] ?? 0,
      speed: cd.speed,
      throttle: cd.throttle,
      brake: cd.brake,
      gear: cd.gear,
      drs: cd.drs,
    });
  }

  // Sort by distance and deduplicate overlapping segments (keep last 400 points = ~1 lap)
  const sorted = result
    .sort((a, b) => a.distance - b.distance)
    .slice(-400);

  return { driverNumber, points: sorted };
}
