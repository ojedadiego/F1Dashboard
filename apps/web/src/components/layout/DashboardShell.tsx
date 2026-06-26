"use client";

import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CSSProperties, JSX } from "react";
import { useLayoutStore, type WidgetId } from "@/stores/layout";
import { useRaceStore } from "@/stores/race";
import { useJolpicaSessions } from "@/hooks/useJolpicaSessions";
import { TimingTowerWidget } from "@/components/widgets/TimingTowerWidget";
import { TrackMapWidget } from "@/components/widgets/TrackMapWidget";
import { TelemetryOverlayWidget } from "@/components/widgets/TelemetryOverlayWidget";
import { TireDegradationWidget } from "@/components/widgets/TireDegradationWidget";
import { BattleRadarWidget } from "@/components/widgets/BattleRadarWidget";
import { StrategyPredictorWidget } from "@/components/widgets/StrategyPredictorWidget";
import { TeamRadioWidget } from "@/components/widgets/TeamRadioWidget";
import { WeatherWidget } from "@/components/widgets/WeatherWidget";
import { RaceControlWidget } from "@/components/widgets/RaceControlWidget";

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

// ─── Sortable widget card ─────────────────────────────────────────────────────

function SortableWidget({
  id,
  w,
  h,
}: {
  id: WidgetId;
  w: number;
  h: number;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style: CSSProperties = {
    gridColumn: `span ${w * 2}`,
    gridRow: `span ${h}`,
    background: "var(--color-surface)",
    border: `1px solid ${isDragging ? "var(--color-purple)" : "var(--color-border)"}`,
    borderRadius: "var(--radius)",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
    zIndex: isDragging ? 10 : 1,
  };

  const Widget = WIDGET_MAP[id];

  return (
    <div ref={setNodeRef} style={style}>
      {/* Drag handle = title bar */}
      <div
        {...attributes}
        {...listeners}
        style={{
          padding: "4px 10px",
          borderBottom: "1px solid var(--color-border)",
          fontSize: "10px",
          letterSpacing: "0.1em",
          color: "var(--color-text-muted)",
          textTransform: "uppercase",
          flexShrink: 0,
          cursor: isDragging ? "grabbing" : "grab",
          userSelect: "none",
        }}
      >
        {WIDGET_LABELS[id]}
      </div>
      <div style={{ flex: 1, overflow: "hidden", position: "relative" }}>
        <Widget />
      </div>
    </div>
  );
}

// ─── Session selector ─────────────────────────────────────────────────────────

const MGMT_URL =
  process.env.NEXT_PUBLIC_PROXY_MGMT_URL ?? "http://localhost:8081";

function SessionSelector() {
  const { data: sessions, isLoading } = useJolpicaSessions();
  const session = useRaceStore((s) => s.session);

  async function switchSession(sessionKey: string) {
    if (!sessionKey.match(/^\d+$/)) return; // only numeric OpenF1 keys
    try {
      await fetch(`${MGMT_URL}/session/${sessionKey}`, { method: "POST" });
    } catch {
      console.error("[session] switch failed — proxy unreachable");
    }
  }

  return (
    <select
      onChange={(e) => switchSession(e.target.value)}
      style={{
        background: "var(--color-surface-2)",
        border: "1px solid var(--color-border)",
        color: "var(--color-text)",
        borderRadius: "3px",
        padding: "2px 6px",
        fontSize: "11px",
        cursor: "pointer",
        maxWidth: 280,
      }}
      disabled={isLoading}
      defaultValue=""
    >
      <option value="" disabled>
        {isLoading
          ? "Loading sessions…"
          : session
          ? `${session.sessionName} — ${session.circuitShortName}`
          : "Select session"}
      </option>
      {sessions?.map((s) => (
        <option key={s.sessionKey} value={s.sessionKey}>
          {s.label} ({s.date})
        </option>
      ))}
    </select>
  );
}

// ─── Dashboard shell ──────────────────────────────────────────────────────────

export function DashboardShell() {
  const widgets = useLayoutStore((s) => s.widgets);
  const setOrder = useLayoutStore((s) => s.setOrder);
  const toggleVisible = useLayoutStore((s) => s.toggleVisible);
  const resetLayout = useLayoutStore((s) => s.resetLayout);
  const connected = useRaceStore((s) => s.connected);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const visible = widgets
    .filter((w) => w.visible)
    .sort((a, b) => a.order - b.order);

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIds = visible.map((w) => w.id);
    const oldIdx = oldIds.indexOf(active.id as WidgetId);
    const newIdx = oldIds.indexOf(over.id as WidgetId);
    if (oldIdx === -1 || newIdx === -1) return;

    const reordered = [...oldIds];
    reordered.splice(oldIdx, 1);
    reordered.splice(newIdx, 0, active.id as WidgetId);
    setOrder(reordered);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {/* Header */}
      <header style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "6px 14px",
        background: "var(--color-surface)",
        borderBottom: "1px solid var(--color-border)",
        flexShrink: 0,
        flexWrap: "wrap",
      }}>
        <span style={{ fontWeight: 700, letterSpacing: "0.1em", color: "#e10600", flexShrink: 0 }}>
          F1 DASHBOARD
        </span>

        <SessionSelector />

        <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{
            width: 8, height: 8, borderRadius: "50%",
            background: connected ? "var(--color-green)" : "#ef4444",
            display: "inline-block",
            boxShadow: connected ? "0 0 6px var(--color-green)" : "none",
          }} />
          <span style={{ fontSize: "10px", color: "var(--color-text-muted)", letterSpacing: "0.1em" }}>
            {connected ? "LIVE" : "OFFLINE"}
          </span>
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
            fontSize: "10px",
          }}
        >
          Reset
        </button>
      </header>

      {/* Widget toggle bar */}
      <div style={{
        display: "flex",
        gap: "4px",
        padding: "4px 14px",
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
              padding: "2px 7px",
              fontSize: "10px",
              borderRadius: "3px",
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

      {/* Drag-and-drop widget grid */}
      <main style={{
        flex: 1,
        overflow: "auto",
        padding: "8px",
      }}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={visible.map((w) => w.id)}
            strategy={rectSortingStrategy}
          >
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(12, 1fr)",
              gridAutoRows: "minmax(180px, auto)",
              gap: "8px",
              alignContent: "start",
            }}>
              {visible.map((w) => (
                <SortableWidget key={w.id} id={w.id} w={w.w} h={w.h} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </main>
    </div>
  );
}
