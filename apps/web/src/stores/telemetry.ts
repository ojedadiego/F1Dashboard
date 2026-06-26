import { create } from "zustand";
import type { CarDataPoint, LocationPoint } from "@f1-dashboard/types";

// Buffer last N telemetry points per driver for the current lap
// At 3.7 Hz over 120s, one lap ≈ 444 points. Buffer 600 to be safe.
const BUFFER_SIZE = 600;

interface TelemetryState {
  carData: Map<number, CarDataPoint[]>;
  location: Map<number, LocationPoint[]>;

  appendCarData: (points: CarDataPoint[]) => void;
  appendLocation: (points: LocationPoint[]) => void;
  clearForNewSession: () => void;
}

function appendCapped<T>(existing: T[], incoming: T[], cap: number): T[] {
  const combined = [...existing, ...incoming];
  return combined.length > cap ? combined.slice(combined.length - cap) : combined;
}

export const useTelemetryStore = create<TelemetryState>((set) => ({
  carData: new Map(),
  location: new Map(),

  appendCarData(points) {
    set((state) => {
      const next = new Map(state.carData);
      for (const pt of points) {
        const existing = next.get(pt.driverNumber) ?? [];
        next.set(pt.driverNumber, appendCapped(existing, [pt], BUFFER_SIZE));
      }
      return { carData: next };
    });
  },

  appendLocation(points) {
    set((state) => {
      const next = new Map(state.location);
      for (const pt of points) {
        const existing = next.get(pt.driverNumber) ?? [];
        next.set(pt.driverNumber, appendCapped(existing, [pt], BUFFER_SIZE));
      }
      return { location: next };
    });
  },

  clearForNewSession() {
    set({ carData: new Map(), location: new Map() });
  },
}));
