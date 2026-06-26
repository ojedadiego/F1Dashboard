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
} from "@f1-dashboard/types";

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
          const grouped: Record<number, Stint[]> = { ...state.stints };
          for (const s of stints) {
            grouped[s.driverNumber] = [
              ...(grouped[s.driverNumber] ?? []).filter(
                (x) => x.stintNumber !== s.stintNumber
              ),
              s,
            ].sort((a, b) => a.stintNumber - b.stintNumber);
          }
          return { stints: grouped };
        }

        case "team_radio": {
          const msgs = msg.payload as TeamRadioMessage[];
          const existingDates = new Set(state.teamRadio.map((m) => m.date));
          const newMsgs = msgs.filter((m) => !existingDates.has(m.date));
          return {
            teamRadio: [...state.teamRadio, ...newMsgs].slice(-100),
          };
        }

        case "race_control": {
          const msgs = msg.payload as RaceControlMessage[];
          const existingDates = new Set(state.raceControl.map((m) => m.date));
          const newMsgs = msgs.filter((m) => !existingDates.has(m.date));
          return {
            raceControl: [...state.raceControl, ...newMsgs].slice(-200),
          };
        }

        case "weather":
          return { weather: msg.payload as Weather };

        default:
          return state;
      }
    });
  },
}));
