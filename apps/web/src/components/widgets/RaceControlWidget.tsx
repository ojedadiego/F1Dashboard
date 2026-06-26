"use client";

import { useRaceStore } from "@/stores/race";

const FLAG_COLORS: Record<string, string> = {
  GREEN:        "var(--color-green)",
  YELLOW:       "var(--color-yellow)",
  RED:          "#ef4444",
  BLUE:         "#3b82f6",
  CHEQUERED:    "var(--color-text)",
  VIRTUAL_SC:   "var(--color-yellow)",
  SC:           "var(--color-yellow)",
};

export function RaceControlWidget() {
  const messages = useRaceStore((s) => s.raceControl);

  if (messages.length === 0) {
    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        color: "var(--color-text-muted)",
        fontSize: "12px",
      }}>
        No race control messages
      </div>
    );
  }

  const recent = [...messages].reverse().slice(0, 30);

  return (
    <div style={{ overflowY: "auto", height: "100%", padding: "4px 0" }}>
      {recent.map((m, i) => {
        const flagColor = m.flag ? (FLAG_COLORS[m.flag] ?? "var(--color-text)") : "var(--color-text)";
        const time = new Date(m.date).toLocaleTimeString("en-GB", { timeStyle: "medium" });
        return (
          <div
            key={i}
            style={{
              padding: "4px 10px",
              borderBottom: "1px solid var(--color-border)",
              borderLeft: `3px solid ${flagColor}`,
              fontSize: "11px",
              lineHeight: 1.4,
            }}
          >
            <span style={{ color: "var(--color-text-muted)", marginRight: "8px" }}>{time}</span>
            {m.lap !== null && (
              <span style={{ color: "var(--color-text-muted)", marginRight: "8px" }}>
                L{m.lap}
              </span>
            )}
            <span>{m.message}</span>
          </div>
        );
      })}
    </div>
  );
}
