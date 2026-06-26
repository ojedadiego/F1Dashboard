"use client";

import { useState } from "react";
import { useRaceStore } from "@/stores/race";
import type { MiniSectorStatus, SectorTime, DriverTiming } from "@f1-dashboard/types";

// ─── Colours ──────────────────────────────────────────────────────────────────

const SEGMENT_COLOR: Record<MiniSectorStatus, string> = {
  purple: "var(--color-purple)",
  green:  "var(--color-green)",
  yellow: "var(--color-yellow)",
  none:   "var(--color-border)",
};

const TIRE_COLOR: Record<string, string> = {
  SOFT:         "var(--color-tire-soft)",
  MEDIUM:       "var(--color-tire-medium)",
  HARD:         "var(--color-tire-hard)",
  INTERMEDIATE: "var(--color-tire-inter)",
  WET:          "var(--color-tire-wet)",
};

const TIRE_LETTER: Record<string, string> = {
  SOFT: "S", MEDIUM: "M", HARD: "H", INTERMEDIATE: "I", WET: "W",
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function MiniSectors({ sector }: { sector: SectorTime }) {
  return (
    <div style={{ display: "flex", gap: "1px", alignItems: "center" }}>
      {sector.segments.map((s, i) => (
        <div
          key={i}
          style={{
            width: 5,
            height: 10,
            borderRadius: 1,
            background: SEGMENT_COLOR[s],
          }}
        />
      ))}
    </div>
  );
}

function SectorCell({ sector }: { sector: SectorTime }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2px", alignItems: "flex-start" }}>
      <span style={{ color: SEGMENT_COLOR[sector.status], fontSize: "11px", fontVariantNumeric: "tabular-nums" }}>
        {sector.value || "—"}
      </span>
      <MiniSectors sector={sector} />
    </div>
  );
}

function TireBadge({ driverNumber }: { driverNumber: number }) {
  const stints = useRaceStore((s) => s.stints[driverNumber] ?? []);
  const current = stints[stints.length - 1];
  if (!current) return <span style={{ color: "var(--color-text-muted)" }}>—</span>;

  const compound = current.compound;
  const age = current.lapEnd != null
    ? current.lapEnd - current.lapStart
    : "?";

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
      <span style={{
        color: TIRE_COLOR[compound] ?? "var(--color-text)",
        fontWeight: 700,
        fontSize: "11px",
      }}>
        {TIRE_LETTER[compound] ?? compound.slice(0, 1)}
      </span>
      <span style={{ color: "var(--color-text-muted)", fontSize: "10px" }}>{age}</span>
    </div>
  );
}

// ─── Find fastest lap driver ──────────────────────────────────────────────────

function fastestLapDriver(tower: DriverTiming[]): number | null {
  let best: DriverTiming | null = null;
  for (const d of tower) {
    if (!d.bestLapTime) continue;
    if (!best || d.bestLapTime < best.bestLapTime) best = d;
  }
  return best?.driverNumber ?? null;
}

// ─── Main widget ──────────────────────────────────────────────────────────────

export function TimingTowerWidget() {
  const tower = useRaceStore((s) => s.timingTower);
  const [showGap, setShowGap] = useState(true);

  if (tower.length === 0) {
    return <Empty text="Waiting for timing data…" />;
  }

  const fastestDriver = fastestLapDriver(tower);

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
            zIndex: 1,
          }}>
            <Th>P</Th>
            <Th>Driver</Th>
            <Th
              onClick={() => setShowGap((v) => !v)}
              style={{ cursor: "pointer", userSelect: "none" }}
            >
              {showGap ? "Gap" : "Int"}
            </Th>
            <Th>Last</Th>
            <Th>S1</Th>
            <Th>S2</Th>
            <Th>S3</Th>
            <Th>Tire</Th>
          </tr>
        </thead>
        <tbody>
          {tower.map((d) => {
            const isFastest = d.driverNumber === fastestDriver;
            const isPit = d.isInPit;

            return (
              <tr
                key={d.driverNumber}
                style={{
                  borderBottom: "1px solid var(--color-border)",
                  background: isFastest
                    ? "rgba(168,85,247,0.08)"
                    : isPit
                    ? "rgba(234,179,8,0.06)"
                    : "transparent",
                }}
              >
                <Td>
                  <span style={{ color: "var(--color-text-muted)" }}>{d.position}</span>
                </Td>
                <Td>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ fontWeight: 700 }}>#{d.driverNumber}</span>
                    {isPit && (
                      <span style={{
                        fontSize: "9px",
                        background: "var(--color-yellow)",
                        color: "#000",
                        padding: "0 3px",
                        borderRadius: "2px",
                        fontWeight: 700,
                      }}>
                        {d.isPitOut ? "OUT" : "PIT"}
                      </span>
                    )}
                    {d.status === "retired" && (
                      <span style={{ fontSize: "9px", color: "#ef4444" }}>OUT</span>
                    )}
                  </div>
                </Td>
                <Td>
                  <span style={{
                    color: d.position === 1 ? "var(--color-text-muted)" : "var(--color-text)",
                    fontVariantNumeric: "tabular-nums",
                    fontSize: "11px",
                  }}>
                    {showGap ? (d.gapToLeader || "—") : (d.interval || "—")}
                  </span>
                </Td>
                <Td>
                  <span style={{
                    fontVariantNumeric: "tabular-nums",
                    fontWeight: isFastest ? 700 : 400,
                    color: isFastest ? "var(--color-purple)" : "var(--color-text)",
                  }}>
                    {d.lastLapTime || "—"}
                  </span>
                </Td>
                <Td><SectorCell sector={d.sector1} /></Td>
                <Td><SectorCell sector={d.sector2} /></Td>
                <Td><SectorCell sector={d.sector3} /></Td>
                <Td><TireBadge driverNumber={d.driverNumber} /></Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Th({ children, onClick, style }: {
  children: React.ReactNode;
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  return (
    <th style={{
      padding: "4px 8px",
      textAlign: "left",
      fontWeight: 400,
      fontSize: "10px",
      letterSpacing: "0.05em",
      whiteSpace: "nowrap",
      ...style,
    }} onClick={onClick}>
      {children}
    </th>
  );
}

function Td({ children }: { children: React.ReactNode }) {
  return (
    <td style={{ padding: "5px 8px", verticalAlign: "middle" }}>
      {children}
    </td>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      height: "100%", color: "var(--color-text-muted)", fontSize: "12px",
    }}>
      {text}
    </div>
  );
}
