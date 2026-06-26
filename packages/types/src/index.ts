// ─── Session ─────────────────────────────────────────────────────────────────

export interface Session {
  sessionKey: number;
  meetingKey: number;
  sessionName: string;
  sessionType: "Practice" | "Qualifying" | "Race" | "Sprint";
  year: number;
  circuitShortName: string;
  countryName: string;
  dateStart: string;
  dateEnd: string;
}

// ─── Driver ──────────────────────────────────────────────────────────────────

export interface Driver {
  driverNumber: number;
  broadcastName: string;
  fullName: string;
  nameAcronym: string;
  teamName: string;
  teamColour: string;
  headshotUrl: string;
}

// ─── Timing Tower ────────────────────────────────────────────────────────────

export type MiniSectorStatus = "none" | "yellow" | "green" | "purple";

export interface SectorTime {
  value: string;
  status: MiniSectorStatus;
  segments: MiniSectorStatus[];
}

export interface DriverTiming {
  driverNumber: number;
  position: number;
  gapToLeader: string;
  interval: string;
  lastLapTime: string;
  bestLapTime: string;
  sector1: SectorTime;
  sector2: SectorTime;
  sector3: SectorTime;
  isInPit: boolean;
  isPitOut: boolean;
  status: "on_track" | "pit" | "out" | "retired";
  lapNumber: number;
}

// ─── Tires / Stints ──────────────────────────────────────────────────────────

export type TireCompound = "SOFT" | "MEDIUM" | "HARD" | "INTERMEDIATE" | "WET";

export interface Stint {
  driverNumber: number;
  stintNumber: number;
  compound: TireCompound;
  lapStart: number;
  lapEnd: number | null;
  tyreAgeAtStart: number;
}

// ─── Car Telemetry ───────────────────────────────────────────────────────────

export interface CarDataPoint {
  date: string;
  driverNumber: number;
  speed: number;
  rpm: number;
  gear: number;
  throttle: number;
  brake: boolean;
  drs: number;
}

export interface LocationPoint {
  date: string;
  driverNumber: number;
  x: number;
  y: number;
  z: number;
}

// ─── Track Map ───────────────────────────────────────────────────────────────

export interface CarPosition {
  driverNumber: number;
  x: number;
  y: number;
  z: number;
  timestamp: number;
}

// ─── Intervals / Battles ─────────────────────────────────────────────────────

export interface Interval {
  driverNumber: number;
  gapToLeader: number | null;
  interval: number | null;
  date: string;
}

export interface Battle {
  leadDriverNumber: number;
  chaseDriverNumber: number;
  intervalSeconds: number;
  drsAvailable: boolean;
}

// ─── Team Radio ──────────────────────────────────────────────────────────────

export interface TeamRadioMessage {
  date: string;
  driverNumber: number;
  recordingUrl: string;
  transcript?: string;
}

// ─── Race Control ─────────────────────────────────────────────────────────────

export interface RaceControlMessage {
  date: string;
  lap: number | null;
  category: string;
  flag: string | null;
  message: string;
  scope: string | null;
}

// ─── Weather ─────────────────────────────────────────────────────────────────

export interface Weather {
  date: string;
  airTemperature: number;
  trackTemperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  rainfall: boolean;
  pressure: number;
}

// ─── WebSocket message envelope (proxy → client) ─────────────────────────────

export type WsMessageType =
  | "timing_tower"
  | "car_positions"
  | "intervals"
  | "stints"
  | "car_data"
  | "location"
  | "team_radio"
  | "race_control"
  | "weather"
  | "session_info"
  | "connected";

export interface WsMessage<T = unknown> {
  type: WsMessageType;
  payload: T;
  ts: number;
}

// ─── Telemetry trace (computed, distance-aligned) ────────────────────────────

export interface TelemetryTrace {
  driverNumber: number;
  points: {
    distance: number;
    speed: number;
    throttle: number;
    brake: boolean;
    gear: number;
    drs: number;
  }[];
}

// ─── Tire degradation ────────────────────────────────────────────────────────

export interface DegradationPoint {
  tyreAge: number;
  lapTime: number;
  lapNumber: number;
}

export interface StintDegradation {
  driverNumber: number;
  stintNumber: number;
  compound: TireCompound;
  points: DegradationPoint[];
}
