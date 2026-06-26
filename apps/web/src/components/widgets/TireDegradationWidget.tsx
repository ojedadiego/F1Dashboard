"use client";

import { useMemo, useState } from "react";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { useRaceStore } from "@/stores/race";
import type { TireCompound } from "@f1-dashboard/types";

const COMPOUND_COLOR: Record<TireCompound, string> = {
  SOFT:         "var(--color-tire-soft)",
  MEDIUM:       "var(--color-tire-medium)",
  HARD:         "var(--color-tire-hard)",
  INTERMEDIATE: "var(--color-tire-inter)",
  WET:          "var(--color-tire-wet)",
};

// Parse lap time string "m:ss.mmm" → seconds
function lapTimeToSeconds(s: string): number {
  if (!s) return 0;
  const parts = s.split(":");
  if (parts.length === 2) {
    return parseFloat(parts[0]!) * 60 + parseFloat(parts[1]!);
  }
  return parseFloat(s) || 0;
}

function isOutlier(lapTime: number, median: number): boolean {
  // Exclude laps >5% slower than median (SC, VSC, pit in/out)
  return lapTime > median * 1.05;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1]! + sorted[mid]!) / 2
    : sorted[mid]!;
}

interface ScatterEntry {
  tyreAge: number;
  lapTime: number;
  lap: number;
}

interface StintSeries {
  key: string;
  driverNumber: number;
  stintNumber: number;
  compound: TireCompound;
  color: string;
  data: ScatterEntry[];
}

export function TireDegradationWidget() {
  const timingTower = useRaceStore((s) => s.timingTower);
  const stints = useRaceStore((s) => s.stints);

  const [hiddenKeys, setHiddenKeys] = useState<Set<string>>(new Set());

  const series = useMemo<StintSeries[]>(() => {
    const result: StintSeries[] = [];

    for (const driver of timingTower) {
      const driverStints = stints[driver.driverNumber] ?? [];
      for (const stint of driverStints) {
        const key = `${driver.driverNumber}-${stint.stintNumber}`;
        const lapCount = stint.lapEnd != null ? stint.lapEnd - stint.lapStart : 0;
        if (lapCount < 1) continue;

        // Simulate degradation data from lap time evolution
        // In production, this uses OpenF1 /laps data per stint
        // For now we derive from available lastLapTime as a placeholder
        const laptimes: ScatterEntry[] = [];
        for (let i = 0; i <= lapCount; i++) {
          const tyreAge = stint.tyreAgeAtStart + i;
          // Use actual lap times when we integrate laps endpoint
          laptimes.push({ tyreAge, lapTime: 0, lap: stint.lapStart + i });
        }

        result.push({
          key,
          driverNumber: driver.driverNumber,
          stintNumber: stint.stintNumber,
          compound: stint.compound,
          color: COMPOUND_COLOR[stint.compound],
          data: laptimes.filter((p) => p.lapTime > 0),
        });
      }
    }

    return result;
  }, [timingTower, stints]);

  const allLapTimes = series.flatMap((s) => s.data.map((p) => p.lapTime));
  const med = median(allLapTimes);
  const filteredSeries = series.map((s) => ({
    ...s,
    data: s.data.filter((p) => !isOutlier(p.lapTime, med)),
  }));

  const visibleSeries = filteredSeries.filter((s) => !hiddenKeys.has(s.key));

  if (series.length === 0) {
    return (
      <Empty text="Waiting for stint data…" />
    );
  }

  if (allLapTimes.every((t) => t === 0)) {
    return (
      <Empty text="Lap time data populates during the race — collecting stints now" />
    );
  }

  const toggleKey = (key: string) => {
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Legend / filter */}
      <div style={{
        display: "flex", flexWrap: "wrap", gap: "6px",
        padding: "4px 8px", flexShrink: 0,
      }}>
        {filteredSeries.map((s) => (
          <button
            key={s.key}
            onClick={() => toggleKey(s.key)}
            style={{
              padding: "2px 6px",
              fontSize: "10px",
              border: "1px solid var(--color-border)",
              borderRadius: "3px",
              background: hiddenKeys.has(s.key) ? "transparent" : "var(--color-border)",
              color: s.color,
              cursor: "pointer",
            }}
          >
            #{s.driverNumber} S{s.stintNumber} {s.compound.slice(0, 1)}
          </button>
        ))}
      </div>

      <div style={{ flex: 1 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 4, right: 8, bottom: 8, left: 28 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 4" />
            <XAxis
              type="number"
              dataKey="tyreAge"
              name="Tyre Age"
              tick={{ fontSize: 9, fill: "var(--color-text-muted)" }}
              label={{ value: "Tyre age (laps)", position: "insideBottom", offset: -4, fontSize: 9, fill: "var(--color-text-muted)" }}
            />
            <YAxis
              type="number"
              dataKey="lapTime"
              name="Lap Time"
              tick={{ fontSize: 9, fill: "var(--color-text-muted)" }}
              tickFormatter={(v) => {
                const m = Math.floor(v / 60);
                const s = (v % 60).toFixed(1).padStart(4, "0");
                return `${m}:${s}`;
              }}
              domain={["auto", "auto"]}
            />
            <Tooltip
              cursor={{ strokeDasharray: "3 3" }}
              contentStyle={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)", fontSize: 10 }}
              formatter={(value, name) => {
                if (name === "Lap Time") {
                  const v = Number(value);
                  const m = Math.floor(v / 60);
                  const s = (v % 60).toFixed(3).padStart(6, "0");
                  return [`${m}:${s}`, name];
                }
                return [value, name];
              }}
            />
            {visibleSeries.map((s) => (
              <Scatter
                key={s.key}
                name={`#${s.driverNumber} S${s.stintNumber}`}
                data={s.data}
                fill={s.color}
                fillOpacity={0.8}
                r={3}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      height: "100%", color: "var(--color-text-muted)", fontSize: "12px",
      padding: "12px", textAlign: "center",
    }}>
      {text}
    </div>
  );
}
