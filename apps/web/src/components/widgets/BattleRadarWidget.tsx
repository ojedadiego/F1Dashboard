"use client";

import { useRaceStore } from "@/stores/race";
import type { Battle } from "@f1-dashboard/types";

function detectBattles(
  intervals: ReturnType<typeof useRaceStore.getState>["intervals"]
): Battle[] {
  const battles: Battle[] = [];
  for (let i = 0; i < intervals.length - 1; i++) {
    const chase = intervals[i];
    const lead = intervals[i + 1];
    if (!chase || !lead) continue;
    const gap = chase.interval;
    if (gap !== null && gap <= 2.0) {
      battles.push({
        leadDriverNumber: lead.driverNumber,
        chaseDriverNumber: chase.driverNumber,
        intervalSeconds: gap,
        drsAvailable: gap <= 1.0,
      });
    }
  }
  return battles;
}

export function BattleRadarWidget() {
  const intervals = useRaceStore((s) => s.intervals);
  const battles = detectBattles(intervals);

  if (battles.length === 0) {
    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        color: "var(--color-text-muted)",
        fontSize: "12px",
      }}>
        No active battles
      </div>
    );
  }

  return (
    <div style={{ padding: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
      {battles.map((b) => (
        <div
          key={`${b.leadDriverNumber}-${b.chaseDriverNumber}`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "6px 10px",
            background: "var(--color-surface-2)",
            borderRadius: "var(--radius)",
            border: `1px solid ${b.drsAvailable ? "var(--color-green)" : "var(--color-border)"}`,
          }}
        >
          <span style={{ fontWeight: 700 }}>#{b.leadDriverNumber}</span>
          <span style={{ color: "var(--color-text-muted)" }}>vs</span>
          <span style={{ fontWeight: 700 }}>#{b.chaseDriverNumber}</span>
          <span style={{
            marginLeft: "auto",
            color: b.drsAvailable ? "var(--color-green)" : "var(--color-yellow)",
            fontWeight: 700,
          }}>
            {b.intervalSeconds.toFixed(3)}s
          </span>
          {b.drsAvailable && (
            <span style={{
              background: "var(--color-green)",
              color: "#000",
              padding: "1px 5px",
              borderRadius: "3px",
              fontSize: "10px",
              fontWeight: 700,
            }}>
              DRS
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
