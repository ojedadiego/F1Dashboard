import { create } from "zustand";
import { persist } from "zustand/middleware";

export type WidgetId =
  | "timing_tower"
  | "track_map"
  | "telemetry_overlay"
  | "tire_degradation"
  | "battle_radar"
  | "strategy_predictor"
  | "team_radio"
  | "weather"
  | "race_control";

export interface WidgetConfig {
  id: WidgetId;
  visible: boolean;
  order: number;
  w: number;
  h: number;
}

const DEFAULT_LAYOUT: WidgetConfig[] = [
  { id: "timing_tower",       visible: true,  order: 0, w: 3, h: 4 },
  { id: "track_map",          visible: true,  order: 1, w: 3, h: 4 },
  { id: "telemetry_overlay",  visible: true,  order: 2, w: 6, h: 3 },
  { id: "tire_degradation",   visible: true,  order: 3, w: 3, h: 3 },
  { id: "battle_radar",       visible: true,  order: 4, w: 3, h: 2 },
  { id: "strategy_predictor", visible: true,  order: 5, w: 3, h: 2 },
  { id: "team_radio",         visible: true,  order: 6, w: 3, h: 3 },
  { id: "weather",            visible: true,  order: 7, w: 2, h: 1 },
  { id: "race_control",       visible: true,  order: 8, w: 4, h: 2 },
];

interface LayoutState {
  widgets: WidgetConfig[];
  setOrder: (ids: WidgetId[]) => void;
  toggleVisible: (id: WidgetId) => void;
  resetLayout: () => void;
}

// INV-004: persisted to localStorage via zustand/middleware
export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      widgets: DEFAULT_LAYOUT,

      setOrder(ids) {
        set((state) => ({
          widgets: ids.map((id, order) => {
            const existing = state.widgets.find((w) => w.id === id);
            return existing ? { ...existing, order } : { id, visible: true, order, w: 3, h: 3 };
          }),
        }));
      },

      toggleVisible(id) {
        set((state) => ({
          widgets: state.widgets.map((w) =>
            w.id === id ? { ...w, visible: !w.visible } : w
          ),
        }));
      },

      resetLayout() {
        set({ widgets: DEFAULT_LAYOUT });
      },
    }),
    {
      name: "f1-dashboard-layout",
    }
  )
);
