"use client";

import { useRaceStore } from "@/stores/race";

const SECTOR_COLORS: Record<string, string> = {
  purple: "var(--color-purple)",
  green:  "var(--color-green)",
  yellow: "var(--color-yellow)",
  none:   "var(--color-text-muted)",
};

export function TimingTowerWidget() {
  const tower = useRaceStore((s) => s.timingTower);
  const stints = useRaceStore((s) => s.stints);

  if (tower.length === 0) {
    return <Placeholder text="Waiting for timing data…" />;
  }

  return (
    <div style={{ overflowY: "auto", height: "100%" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
        <thead>
          <tr style={{ borderBottom: "1px solid var(--color-border)", color: "var(--color-text-muted)" }}>
            <th style={th}>P</th>
            <th style={th}>Driver</th>
            <th style={th}>Gap</th>
            <th style={th}>Int</th>
            <th style={th}>Last Lap</th>
            <th style={th}>S1</th>
            <th style={th}>S2</th>
            <th style={th}>S3</th>
            <th style={th}>Tire</th>
          </tr>
        </thead>
        <tbody>
          {tower.map((d) => {
            const driverStints = stints[d.driverNumber] ?? [];
            const currentStint = driverStints[driverStints.length - 1];
            const compound = currentStint?.compound ?? "—";

            return (
              <tr
                key={d.driverNumber}
                style={{
                  borderBottom: "1px solid var(--color-border)",
                  background: d.isInPit ? "rgba(234,179,8,0.05)" : "transparent",
                }}
              >
                <td style={td}>{d.position}</td>
                <td style={{ ...td, fontWeight: 700 }}>{d.driverNumber}</td>
                <td style={td}>{d.gapToLeader}</td>
                <td style={td}>{d.interval}</td>
                <td style={{ ...td, color: sectorColor(d.sector1.status) }}>
                  {d.lastLapTime}
                </td>
                <td style={{ ...td, color: sectorColor(d.sector1.status) }}>
                  {d.sector1.value}
                </td>
                <td style={{ ...td, color: sectorColor(d.sector2.status) }}>
                  {d.sector2.value}
                </td>
                <td style={{ ...td, color: sectorColor(d.sector3.status) }}>
                  {d.sector3.value}
                </td>
                <td style={{ ...td, color: tireColor(compound) }}>
                  {compound.slice(0, 1)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const th: React.CSSProperties = {
  padding: "4px 8px",
  textAlign: "left",
  fontWeight: 400,
  fontSize: "10px",
  letterSpacing: "0.05em",
};

const td: React.CSSProperties = {
  padding: "4px 8px",
};

function sectorColor(status: string): string {
  return SECTOR_COLORS[status] ?? SECTOR_COLORS["none"]!;
}

function tireColor(compound: string): string {
  const map: Record<string, string> = {
    SOFT: "var(--color-tire-soft)",
    MEDIUM: "var(--color-tire-medium)",
    HARD: "var(--color-tire-hard)",
    INTERMEDIATE: "var(--color-tire-inter)",
    WET: "var(--color-tire-wet)",
  };
  return map[compound] ?? "var(--color-text-muted)";
}

function Placeholder({ text }: { text: string }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: "100%",
      color: "var(--color-text-muted)",
      fontSize: "12px",
    }}>
      {text}
    </div>
  );
}
