"use client";

import { useState, useMemo } from "react";
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { useRaceStore } from "@/stores/race";
import { useTelemetryTraces } from "@/hooks/useTelemetryTraces";
import type { TelemetryTrace } from "@f1-dashboard/types";

// ─── Delta computation ────────────────────────────────────────────────────────

interface MergedPoint {
  distance: number;
  speedA?: number;
  speedB?: number;
  throttleA?: number;
  throttleB?: number;
  brakeA?: number;
  brakeB?: number;
  delta?: number;
}

function mergeTraces(
  traceA: TelemetryTrace | null,
  traceB: TelemetryTrace | null
): MergedPoint[] {
  if (!traceA && !traceB) return [];

  // Collect all unique distance ticks
  const distSet = new Set<number>();
  traceA?.points.forEach((p) => distSet.add(Math.round(p.distance)));
  traceB?.points.forEach((p) => distSet.add(Math.round(p.distance)));
  const distances = Array.from(distSet).sort((a, b) => a - b);

  function nearestValue<K extends keyof TelemetryTrace["points"][number]>(
    trace: TelemetryTrace | null,
    dist: number,
    key: K
  ): number | undefined {
    if (!trace || trace.points.length === 0) return undefined;
    let best = trace.points[0]!;
    let bestDiff = Math.abs(best.distance - dist);
    for (const p of trace.points) {
      const diff = Math.abs(p.distance - dist);
      if (diff < bestDiff) { best = p; bestDiff = diff; }
      if (diff > bestDiff + 50) break; // sorted, can stop early
    }
    if (bestDiff > 100) return undefined; // too far
    return Number(best[key]);
  }

  return distances.map((dist) => {
    const sA = nearestValue(traceA, dist, "speed");
    const sB = nearestValue(traceB, dist, "speed");
    const tA = nearestValue(traceA, dist, "throttle");
    const tB = nearestValue(traceB, dist, "throttle");
    const bA = nearestValue(traceA, dist, "brake");
    const bB = nearestValue(traceB, dist, "brake");

    // Delta: positive = A is ahead at this point
    const delta = sA != null && sB != null ? sA - sB : undefined;

    return {
      distance: dist,
      speedA: sA,
      speedB: sB,
      throttleA: tA,
      throttleB: tB,
      brakeA: bA != null ? (bA ? 100 : 0) : undefined,
      brakeB: bB != null ? (bB ? 100 : 0) : undefined,
      delta,
    };
  });
}

// ─── Driver picker ────────────────────────────────────────────────────────────

function DriverSelect({
  value,
  onChange,
  label,
  color,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  label: string;
  color: string;
}) {
  const tower = useRaceStore((s) => s.timingTower);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <span style={{ fontSize: "10px", color: "var(--color-text-muted)", width: 16 }}>{label}</span>
      <div style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value ? parseInt(e.target.value, 10) : null)}
        style={{
          background: "var(--color-surface-2)",
          border: "1px solid var(--color-border)",
          color: "var(--color-text)",
          borderRadius: "3px",
          padding: "2px 4px",
          fontSize: "11px",
          cursor: "pointer",
        }}
      >
        <option value="">— Select —</option>
        {tower.map((d) => (
          <option key={d.driverNumber} value={d.driverNumber}>
            #{d.driverNumber} (P{d.position})
          </option>
        ))}
      </select>
    </div>
  );
}

// ─── Main widget ──────────────────────────────────────────────────────────────

export function TelemetryOverlayWidget() {
  const [driverA, setDriverA] = useState<number | null>(null);
  const [driverB, setDriverB] = useState<number | null>(null);

  const { traceA, traceB } = useTelemetryTraces(driverA, driverB);
  const merged = useMemo(() => mergeTraces(traceA, traceB), [traceA, traceB]);

  const hasTelemetry = driverA != null || driverB != null;
  const hasData = merged.length > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", gap: "4px" }}>
      {/* Driver pickers */}
      <div style={{ display: "flex", gap: "16px", padding: "6px 12px", flexShrink: 0 }}>
        <DriverSelect value={driverA} onChange={setDriverA} label="A" color="#3b82f6" />
        <DriverSelect value={driverB} onChange={setDriverB} label="B" color="#f97316" />
        {hasTelemetry && !hasData && (
          <span style={{ fontSize: "11px", color: "var(--color-text-muted)", alignSelf: "center" }}>
            Collecting telemetry…
          </span>
        )}
      </div>

      {!hasTelemetry && (
        <div style={{
          flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
          color: "var(--color-text-muted)", fontSize: "12px",
        }}>
          Select two drivers to compare telemetry
        </div>
      )}

      {hasData && (
        <>
          {/* Speed + brake/throttle */}
          <div style={{ flex: 2 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={merged} margin={{ top: 4, right: 8, bottom: 0, left: 28 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 4" vertical={false} />
                <XAxis
                  dataKey="distance"
                  type="number"
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 9, fill: "var(--color-text-muted)" }}
                  tickFormatter={(v) => `${Math.round(v)}m`}
                />
                <YAxis
                  yAxisId="speed"
                  domain={[0, 360]}
                  tick={{ fontSize: 9, fill: "var(--color-text-muted)" }}
                  tickFormatter={(v) => `${v}`}
                  label={{ value: "km/h", angle: -90, position: "insideLeft", fontSize: 9, fill: "var(--color-text-muted)" }}
                />
                <Tooltip
                  contentStyle={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)", fontSize: 10 }}
                  labelFormatter={(v) => `${Math.round(Number(v))}m`}
                  formatter={(value, name) => [Math.round(Number(value)), name]}
                />
                {driverA != null && (
                  <Line yAxisId="speed" type="monotone" dataKey="speedA" stroke="#3b82f6"
                    dot={false} strokeWidth={1.5} name={`#${driverA} Speed`} isAnimationActive={false} />
                )}
                {driverB != null && (
                  <Line yAxisId="speed" type="monotone" dataKey="speedB" stroke="#f97316"
                    dot={false} strokeWidth={1.5} name={`#${driverB} Speed`} isAnimationActive={false} />
                )}
                {driverA != null && (
                  <Area yAxisId="speed" type="monotone" dataKey="brakeA" stroke="none"
                    fill="#ef4444" fillOpacity={0.3} name={`#${driverA} Brake`} isAnimationActive={false} />
                )}
                {driverB != null && (
                  <Area yAxisId="speed" type="monotone" dataKey="brakeB" stroke="none"
                    fill="#fbbf24" fillOpacity={0.2} name={`#${driverB} Brake`} isAnimationActive={false} />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Delta trace (A − B speed) */}
          {driverA != null && driverB != null && (
            <div style={{ flex: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={merged} margin={{ top: 0, right: 8, bottom: 4, left: 28 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 4" vertical={false} />
                  <XAxis
                    dataKey="distance"
                    type="number"
                    domain={["auto", "auto"]}
                    tick={{ fontSize: 9, fill: "var(--color-text-muted)" }}
                    tickFormatter={(v) => `${Math.round(v)}m`}
                  />
                  <YAxis
                    yAxisId="delta"
                    tick={{ fontSize: 9, fill: "var(--color-text-muted)" }}
                    tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}`}
                    label={{ value: "Δ km/h", angle: -90, position: "insideLeft", fontSize: 9, fill: "var(--color-text-muted)" }}
                  />
                  <ReferenceLine yAxisId="delta" y={0} stroke="var(--color-border)" strokeWidth={1} />
                  <Tooltip
                    contentStyle={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)", fontSize: 10 }}
                    labelFormatter={(v) => `${Math.round(Number(v))}m`}
                    formatter={(value) => [`${Number(value) > 0 ? "+" : ""}${Math.round(Number(value))}`, `#${driverA} vs #${driverB}`]}
                  />
                  <Area
                    yAxisId="delta"
                    type="monotone"
                    dataKey="delta"
                    stroke="#a855f7"
                    fill="#a855f7"
                    fillOpacity={0.15}
                    strokeWidth={1}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </div>
  );
}
