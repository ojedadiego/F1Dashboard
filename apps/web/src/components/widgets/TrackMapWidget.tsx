"use client";

// PixiJS track map — full implementation in issue #19 / #20.
// This stub renders car positions as a 2D scatter plot until the PixiJS
// canvas is wired up.

import { useRaceStore } from "@/stores/race";

export function TrackMapWidget() {
  const positions = useRaceStore((s) => s.carPositions);
  const tower = useRaceStore((s) => s.timingTower);

  if (positions.length === 0) {
    return <Placeholder text="Waiting for position data…" />;
  }

  // Compute bounds for normalizing coordinates
  const xs = positions.map((p) => p.x);
  const ys = positions.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const rangeX = maxX - minX || 1;
  const rangeY = maxY - minY || 1;

  const teamColors: Record<number, string> = {};
  for (const d of tower) {
    teamColors[d.driverNumber] = "#ffffff";
  }

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <svg
        viewBox="0 0 100 100"
        style={{ width: "100%", height: "100%", display: "block" }}
        preserveAspectRatio="xMidYMid meet"
      >
        {positions.map((p) => {
          const cx = ((p.x - minX) / rangeX) * 90 + 5;
          const cy = ((p.y - minY) / rangeY) * 90 + 5;
          return (
            <g key={p.driverNumber}>
              <circle cx={cx} cy={cy} r={2} fill={teamColors[p.driverNumber] ?? "#fff"} />
              <text
                x={cx + 3}
                y={cy + 1}
                fontSize={4}
                fill="var(--color-text-muted)"
              >
                {p.driverNumber}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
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
