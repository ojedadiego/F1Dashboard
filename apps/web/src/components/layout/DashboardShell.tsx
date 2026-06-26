"use client";

import { useLayoutStore } from "@/stores/layout";
import { useRaceStore } from "@/stores/race";
import { TimingTowerWidget } from "@/components/widgets/TimingTowerWidget";
import { TrackMapWidget } from "@/components/widgets/TrackMapWidget";
import { TelemetryOverlayWidget } from "@/components/widgets/TelemetryOverlayWidget";
import { TireDegradationWidget } from "@/components/widgets/TireDegradationWidget";
import { BattleRadarWidget } from "@/components/widgets/BattleRadarWidget";
import { StrategyPredictorWidget } from "@/components/widgets/StrategyPredictorWidget";
import { TeamRadioWidget } from "@/components/widgets/TeamRadioWidget";
import { WeatherWidget } from "@/components/widgets/WeatherWidget";
import { RaceControlWidget } from "@/components/widgets/RaceControlWidget";
import type { WidgetId } from "@/stores/layout";
import type { JSX } from "react";

const WIDGET_MAP: Record<WidgetId, () => JSX.Element> = {
  timing_tower:       TimingTowerWidget,
  track_map:          TrackMapWidget,
  telemetry_overlay:  TelemetryOverlayWidget,
  tire_degradation:   TireDegradationWidget,
  battle_radar:       BattleRadarWidget,
  strategy_predictor: StrategyPredictorWidget,
  team_radio:         TeamRadioWidget,
  weather:            WeatherWidget,
  race_control:       RaceControlWidget,
};

const WIDGET_LABELS: Record<WidgetId, string> = {
  timing_tower:       "Timing Tower",
  track_map:          "Track Map",
  telemetry_overlay:  "Telemetry",
  tire_degradation:   "Tire Degradation",
  battle_radar:       "Battle Radar",
  strategy_predictor: "Strategy",
  team_radio:         "Team Radio",
  weather:            "Weather",
  race_control:       "Race Control",
};

export function DashboardShell() {
  const widgets = useLayoutStore((s) => s.widgets);
  const toggleVisible = useLayoutStore((s) => s.toggleVisible);
  const resetLayout = useLayoutStore((s) => s.resetLayout);
  const connected = useRaceStore((s) => s.connected);
  const session = useRaceStore((s) => s.session);

  const visible = widgets
    .filter((w) => w.visible)
    .sort((a, b) => a.order - b.order);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {/* Header */}
      <header style={{
        display: "flex",
        alignItems: "center",
        gap: "16px",
        padding: "8px 16px",
        background: "var(--color-surface)",
        borderBottom: "1px solid var(--color-border)",
        flexShrink: 0,
      }}>
        <span style={{ fontWeight: 700, letterSpacing: "0.1em", color: "#e10600" }}>
          F1 DASHBOARD
        </span>
        <span style={{ color: "var(--color-text-muted)", fontSize: "11px" }}>
          {session
            ? `${session.sessionName} — ${session.circuitShortName} ${session.year}`
            : "No active session"}
        </span>
        <span style={{
          marginLeft: "auto",
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: connected ? "var(--color-green)" : "#ef4444",
          display: "inline-block",
        }} />
        <span style={{ color: "var(--color-text-muted)", fontSize: "11px" }}>
          {connected ? "LIVE" : "OFFLINE"}
        </span>
        <button
          onClick={resetLayout}
          style={{
            padding: "2px 8px",
            background: "var(--color-surface-2)",
            border: "1px solid var(--color-border)",
            color: "var(--color-text-muted)",
            cursor: "pointer",
            borderRadius: "var(--radius)",
            fontSize: "11px",
          }}
        >
          Reset Layout
        </button>
      </header>

      {/* Widget toggle bar */}
      <div style={{
        display: "flex",
        gap: "4px",
        padding: "4px 16px",
        background: "var(--color-surface-2)",
        borderBottom: "1px solid var(--color-border)",
        flexShrink: 0,
        overflowX: "auto",
      }}>
        {widgets.map((w) => (
          <button
            key={w.id}
            onClick={() => toggleVisible(w.id)}
            style={{
              padding: "2px 8px",
              fontSize: "11px",
              borderRadius: "var(--radius)",
              border: "1px solid var(--color-border)",
              background: w.visible ? "var(--color-border)" : "transparent",
              color: w.visible ? "var(--color-text)" : "var(--color-text-muted)",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {WIDGET_LABELS[w.id]}
          </button>
        ))}
      </div>

      {/* Widget grid */}
      <main style={{
        flex: 1,
        overflow: "auto",
        display: "grid",
        gridTemplateColumns: "repeat(12, 1fr)",
        gridAutoRows: "minmax(180px, auto)",
        gap: "8px",
        padding: "8px",
        alignContent: "start",
      }}>
        {visible.map((w) => {
          const Widget = WIDGET_MAP[w.id];
          return (
            <div
              key={w.id}
              style={{
                gridColumn: `span ${w.w * 2}`,
                gridRow: `span ${w.h}`,
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius)",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div style={{
                padding: "4px 10px",
                borderBottom: "1px solid var(--color-border)",
                fontSize: "10px",
                letterSpacing: "0.1em",
                color: "var(--color-text-muted)",
                textTransform: "uppercase",
                flexShrink: 0,
              }}>
                {WIDGET_LABELS[w.id]}
              </div>
              <div style={{ flex: 1, overflow: "hidden" }}>
                <Widget />
              </div>
            </div>
          );
        })}
      </main>
    </div>
  );
}
