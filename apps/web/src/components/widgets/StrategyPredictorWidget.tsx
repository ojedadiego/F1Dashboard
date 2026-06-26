"use client";

import { useMemo } from "react";
import { useRaceStore } from "@/stores/race";
import type { TireCompound } from "@f1-dashboard/types";

// Estimated typical stint lengths by compound (laps)
// Used to compute pit window when no historical data available
const TYPICAL_STINT: Record<TireCompound, number> = {
  SOFT: 22,
  MEDIUM: 34,
  HARD: 45,
  INTERMEDIATE: 30,
  WET: 40,
};

const TIRE_LETTER: Record<TireCompound, string> = {
  SOFT: "S", MEDIUM: "M", HARD: "H", INTERMEDIATE: "I", WET: "W",
};

const TIRE_COLOR: Record<TireCompound, string> = {
  SOFT:         "var(--color-tire-soft)",
  MEDIUM:       "var(--color-tire-medium)",
  HARD:         "var(--color-tire-hard)",
  INTERMEDIATE: "var(--color-tire-inter)",
  WET:          "var(--color-tire-wet)",
};

// Pit stop time loss estimate (seconds)
const PIT_LOSS = 20;

interface StrategyRow {
  driverNumber: number;
  position: number;
  compound: TireCompound;
  tyreAge: number;
  estimatedWindow: number; // laps remaining until ideal pit
  undercut: number | null; // gap_minus_pit_loss for nearest rival ahead
  windowLabel: string;
}

export function StrategyPredictorWidget() {
  const timingTower = useRaceStore((s) => s.timingTower);
  const stints = useRaceStore((s) => s.stints);
  const intervals = useRaceStore((s) => s.intervals);

  const rows = useMemo<StrategyRow[]>(() => {
    return timingTower.map((d) => {
      const driverStints = stints[d.driverNumber] ?? [];
      const current = driverStints[driverStints.length - 1];
      if (!current) {
        return {
          driverNumber: d.driverNumber,
          position: d.position,
          compound: "MEDIUM",
          tyreAge: 0,
          estimatedWindow: 99,
          undercut: null,
          windowLabel: "—",
        };
      }

      const ageNow = current.lapEnd != null
        ? current.lapEnd - current.lapStart + current.tyreAgeAtStart
        : current.tyreAgeAtStart;

      const typical = TYPICAL_STINT[current.compound];
      const lapsRemaining = typical - ageNow;
      const windowLabel =
        lapsRemaining <= 0 ? "NOW" :
        lapsRemaining <= 3 ? `~${lapsRemaining}L` :
        `${lapsRemaining}L`;

      // Find the car directly ahead in intervals
      const myInterval = intervals.find((iv) => iv.driverNumber === d.driverNumber);
      const gapAhead = myInterval?.interval ?? null;
      const undercut = gapAhead != null ? gapAhead - PIT_LOSS : null;

      return {
        driverNumber: d.driverNumber,
        position: d.position,
        compound: current.compound,
        tyreAge: ageNow,
        estimatedWindow: lapsRemaining,
        undercut,
        windowLabel,
      };
    });
  }, [timingTower, stints, intervals]);

  if (rows.length === 0) {
    return (
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        height: "100%", color: "var(--color-text-muted)", fontSize: "12px",
      }}>
        Waiting for stint data…
      </div>
    );
  }

  return (
    <div style={{ overflowY: "auto", height: "100%" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
        <thead>
          <tr style={{
            borderBottom: "1px solid var(--color-border)",
            color: "var(--color-text-muted)",
            position: "sticky",
            top: 0,
            background: "var(--color-surface)",
          }}>
            <Th>P</Th>
            <Th>DRV</Th>
            <Th>Tire</Th>
            <Th>Age</Th>
            <Th>Window</Th>
            <Th title="Gap to car ahead minus pit loss. Negative = undercut viable">
              Undercut
            </Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isUrgent = row.estimatedWindow <= 0;
            const undercutViable = row.undercut !== null && row.undercut < 0;

            return (
              <tr
                key={row.driverNumber}
                style={{
                  borderBottom: "1px solid var(--color-border)",
                  background: isUrgent ? "rgba(239,68,68,0.06)" : "transparent",
                }}
              >
                <Td>
                  <span style={{ color: "var(--color-text-muted)" }}>{row.position}</span>
                </Td>
                <Td>#{row.driverNumber}</Td>
                <Td>
                  <span style={{ color: TIRE_COLOR[row.compound], fontWeight: 700 }}>
                    {TIRE_LETTER[row.compound]}
                  </span>
                </Td>
                <Td>{row.tyreAge}L</Td>
                <Td>
                  <span style={{
                    color: isUrgent ? "#ef4444"
                      : row.estimatedWindow <= 3 ? "var(--color-yellow)"
                      : "var(--color-text)",
                    fontWeight: isUrgent ? 700 : 400,
                  }}>
                    {row.windowLabel}
                  </span>
                </Td>
                <Td>
                  {row.undercut === null ? (
                    <span style={{ color: "var(--color-text-muted)" }}>—</span>
                  ) : (
                    <span style={{
                      color: undercutViable ? "var(--color-green)" : "var(--color-text-muted)",
                      fontWeight: undercutViable ? 700 : 400,
                    }}>
                      {row.undercut > 0 ? "+" : ""}
                      {row.undercut.toFixed(1)}s
                    </span>
                  )}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Th({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <th style={{ padding: "4px 8px", textAlign: "left", fontWeight: 400, fontSize: "10px", whiteSpace: "nowrap" }} title={title}>
      {children}
    </th>
  );
}

function Td({ children }: { children: React.ReactNode }) {
  return <td style={{ padding: "4px 8px", verticalAlign: "middle" }}>{children}</td>;
}
