import { create } from "zustand";
import type {
  DriverTiming,
  CarPosition,
  Interval,
  Stint,
  TeamRadioMessage,
  RaceControlMessage,
  Weather,
  Session,
  WsMessage,
  CarDataPoint,
  LocationPoint,
} from "@f1-dashboard/types";
import { useTelemetryStore } from "./telemetry";

interface RaceState {
  connected: boolean;
  session: Session | null;
  timingTower: DriverTiming[];
  carPositions: CarPosition[];
  intervals: Interval[];
  stints: Record<number, Stint[]>;
  teamRadio: TeamRadioMessage[];
  raceControl: RaceControlMessage[];
  weather: Weather | null;

  applyMessage: (msg: WsMessage) => void;
}

export const useRaceStore = create<RaceState>((set) => ({
  connected: false,
  session: null,
  timingTower: [],
  carPositions: [],
  intervals: [],
  stints: {},
  teamRadio: [],
  raceControl: [],
  weather: null,

  applyMessage(msg: WsMessage) {
    // Telemetry goes to a separate store — handled here to avoid re-renders
    if (msg.type === "car_data") {
      useTelemetryStore.getState().appendCarData(msg.payload as CarDataPoint[]);
      return;
    }
    if (msg.type === "location") {
      useTelemetryStore.getState().appendLocation(msg.payload as LocationPoint[]);
      return;
    }

    set((state) => {
      switch (msg.type) {
        case "connected":
          return { connected: true };

        case "session_info":
          return { session: msg.payload as Session };

        case "timing_tower":
          return { timingTower: msg.payload as DriverTiming[] };

        case "car_positions":
          return { carPositions: msg.payload as CarPosition[] };

        case "intervals":
          return { intervals: msg.payload as Interval[] };

        case "stints": {
          const stints = msg.payload as Stint[];
          const grouped: Record<number, Stint[]> = {};
          for (const s of stints) {
            const list = grouped[s.driverNumber] ?? [];
            grouped[s.driverNumber] = [
              ...list.filter((x) => x.stintNumber !== s.stintNumber),
              s,
            ].sort((a, b) => a.stintNumber - b.stintNumber);
          }
          return { stints: grouped };
        }

        case "team_radio":
          return { teamRadio: msg.payload as TeamRadioMessage[] };

        case "race_control":
          return { raceControl: msg.payload as RaceControlMessage[] };

        case "weather":
          return { weather: msg.payload as Weather };

        default:
          return state;
      }
    });
  },
}));
