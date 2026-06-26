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
  MiniSectorStatus,
  SectorTime,
  TireCompound,
  CarDataPoint,
  LocationPoint,
} from "@f1-dashboard/types";

// ─── Raw SignalR type helpers ─────────────────────────────────────────────────

type RawObj = Record<string, unknown>;

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function num(v: unknown): number {
  return typeof v === "number" ? v : 0;
}
function bool(v: unknown): boolean {
  return v === true || v === 1;
}
function obj(v: unknown): RawObj {
  return v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as RawObj)
    : {};
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

// ─── Mini-sector status mapping ───────────────────────────────────────────────

// F1 SignalR segment status integer → display color
// 2051 (0x803) = purple (overall fastest)
// 2049 (0x801) = green (personal best, not overall)
// 2048 (0x800) = yellow (normal)
// 0            = not driven / cleared
function mapSegment(status: number): MiniSectorStatus {
  if (status === 2051) return "purple";
  if (status === 2049) return "green";
  if (status >= 2048) return "yellow";
  return "none";
}

function parseSector(raw: RawObj): SectorTime {
  const statusVal = num(raw["Status"]);
  const segmentsRaw = obj(raw["Segments"]);
  const segments: MiniSectorStatus[] = [];
  for (let i = 0; i < 5; i++) {
    const seg = obj(segmentsRaw[String(i)]);
    segments.push(mapSegment(num(seg["Status"])));
  }
  return {
    value: str(raw["Value"]),
    status: mapSegment(statusVal),
    segments,
  };
}

function extractGap(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (typeof raw === "object" && raw !== null) {
    return str((raw as RawObj)["Value"]);
  }
  return "";
}

// ─── Deep merge for partial SignalR updates ───────────────────────────────────

function deepMerge(target: RawObj, source: RawObj): RawObj {
  const result: RawObj = { ...target };
  for (const key of Object.keys(source)) {
    const src = source[key];
    const tgt = target[key];
    if (
      src !== null &&
      typeof src === "object" &&
      !Array.isArray(src) &&
      tgt !== null &&
      typeof tgt === "object" &&
      !Array.isArray(tgt)
    ) {
      result[key] = deepMerge(tgt as RawObj, src as RawObj);
    } else if (src !== undefined) {
      result[key] = src;
    }
  }
  return result;
}

// ─── CarData.z channel mapping ────────────────────────────────────────────────

// Channel IDs from F1's live timing stream (verified against OpenF1 source)
const CH_GEAR = 0;
const CH_RPM = 2;
const CH_SPEED = 3;
const CH_THROTTLE = 4;
const CH_DRS = 5;
const CH_BRAKE = 45;

// ─── State manager ────────────────────────────────────────────────────────────

export class RaceStateManager {
  // Partial raw lines for deep-merge (keyed by racing number string)
  private rawLines = new Map<string, RawObj>();
  // Stint info from TimingAppData (keyed by racing number string)
  private rawStints = new Map<string, unknown[]>();

  // Fully computed state
  private _carPositions = new Map<number, CarPosition>();
  private _intervals: Interval[] = [];
  private _stints = new Map<number, Stint[]>();
  private _teamRadio: TeamRadioMessage[] = [];
  private _raceControl: RaceControlMessage[] = [];
  private _weather: Weather | null = null;
  private _session: Session | null = null;

  // Active session key (set by openf1 poller)
  sessionKey: string | null = null;

  // ── SignalR handlers ────────────────────────────────────────────────────────

  applyTimingData(data: unknown): WsMessage[] {
    const lines = obj(obj(data)["Lines"]);
    for (const [rn, partial] of Object.entries(lines)) {
      const existing = this.rawLines.get(rn) ?? {};
      this.rawLines.set(rn, deepMerge(existing, obj(partial)));
    }
    return [{ type: "timing_tower", payload: this.buildTimingTower(), ts: Date.now() }];
  }

  applyTimingAppData(data: unknown): WsMessage[] {
    const lines = obj(obj(data)["Lines"]);
    for (const [rn, partial] of Object.entries(lines)) {
      const stints = arr(obj(partial)["Stints"]);
      if (stints.length > 0) {
        this.rawStints.set(rn, stints);
      }
    }
    // Re-build timing tower to include updated tire info
    return [{ type: "timing_tower", payload: this.buildTimingTower(), ts: Date.now() }];
  }

  applyPositionZ(decompressed: unknown): WsMessage[] {
    const positions = arr(obj(decompressed)["Position"]);
    for (const entry of positions) {
      const e = obj(entry);
      const ts = Date.now();
      const entries = obj(e["Entries"]);
      for (const [rn, carData] of Object.entries(entries)) {
        const cd = obj(carData);
        const driverNumber = parseInt(rn, 10);
        if (isNaN(driverNumber)) continue;
        this._carPositions.set(driverNumber, {
          driverNumber,
          x: num(cd["X"]),
          y: num(cd["Y"]),
          z: num(cd["Z"]),
          timestamp: ts,
        });
      }
    }
    return [{
      type: "car_positions",
      payload: Array.from(this._carPositions.values()),
      ts: Date.now(),
    }];
  }

  applyCarDataZ(decompressed: unknown): WsMessage[] {
    const entries = arr(obj(decompressed)["Entries"]);
    const points: CarDataPoint[] = [];
    for (const entry of entries) {
      const e = obj(entry);
      const date = str(e["Utc"]);
      const cars = obj(e["Cars"]);
      for (const [rn, carData] of Object.entries(cars)) {
        const driverNumber = parseInt(rn, 10);
        if (isNaN(driverNumber)) continue;
        const channels = obj(obj(carData)["Channels"]);
        points.push({
          date,
          driverNumber,
          gear: num(channels[String(CH_GEAR)]),
          rpm: num(channels[String(CH_RPM)]),
          speed: num(channels[String(CH_SPEED)]),
          throttle: num(channels[String(CH_THROTTLE)]),
          drs: num(channels[String(CH_DRS)]),
          brake: num(channels[String(CH_BRAKE)]) > 0,
        });
      }
    }
    return [{ type: "car_data", payload: points, ts: Date.now() }];
  }

  applyRaceControl(data: unknown): WsMessage[] {
    const raw = obj(data);
    const messagesRaw = arr(raw["Messages"]);
    const newMessages: RaceControlMessage[] = messagesRaw.map((m) => {
      const r = obj(m);
      return {
        date: str(r["Utc"]),
        lap: r["Lap"] != null ? num(r["Lap"]) : null,
        category: str(r["Category"]),
        flag: r["Flag"] ? str(r["Flag"]) : null,
        message: str(r["Message"]),
        scope: r["Scope"] ? str(r["Scope"]) : null,
      };
    });
    const existingDates = new Set(this._raceControl.map((m) => m.date));
    const deduplicated = newMessages.filter((m) => !existingDates.has(m.date));
    this._raceControl = [...this._raceControl, ...deduplicated].slice(-200);
    return [{ type: "race_control", payload: this._raceControl, ts: Date.now() }];
  }

  applyTeamRadio(data: unknown): WsMessage[] {
    const raw = obj(data);
    const capturesRaw = arr(raw["Captures"]);
    const newMessages: TeamRadioMessage[] = capturesRaw.map((m) => {
      const r = obj(m);
      return {
        date: str(r["Utc"]),
        driverNumber: num(r["RacingNumber"]),
        recordingUrl: str(r["Path"]),
      };
    });
    const existingDates = new Set(this._teamRadio.map((m) => m.date));
    const deduplicated = newMessages.filter((m) => !existingDates.has(m.date));
    this._teamRadio = [...this._teamRadio, ...deduplicated].slice(-100);
    return [{ type: "team_radio", payload: this._teamRadio, ts: Date.now() }];
  }

  applySessionInfo(data: unknown): WsMessage[] {
    const raw = obj(data);
    const meeting = obj(raw["Meeting"]);
    const circuit = obj(meeting["Circuit"]);
    this._session = {
      sessionKey: num(raw["Key"]),
      meetingKey: num(meeting["Key"]),
      sessionName: str(raw["Name"]),
      sessionType: (str(raw["Type"]) as Session["sessionType"]) || "Race",
      year: new Date().getFullYear(),
      circuitShortName: str(circuit["ShortName"]),
      countryName: str(obj(meeting["Country"])["Name"]),
      dateStart: str(raw["StartDate"]),
      dateEnd: str(raw["EndDate"]),
    };
    return [{ type: "session_info", payload: this._session, ts: Date.now() }];
  }

  // ── OpenF1 handlers ─────────────────────────────────────────────────────────

  applyOpenF1Intervals(data: unknown[]): WsMessage[] {
    this._intervals = data.map((d) => {
      const r = obj(d as RawObj);
      const gapRaw = r["gap_to_leader"];
      const intervalRaw = r["interval"];
      return {
        driverNumber: num(r["driver_number"]),
        gapToLeader: typeof gapRaw === "number" ? gapRaw : null,
        interval: typeof intervalRaw === "number" ? intervalRaw : null,
        date: str(r["date"]),
      };
    });
    return [{ type: "intervals", payload: this._intervals, ts: Date.now() }];
  }

  applyOpenF1Stints(data: unknown[]): WsMessage[] {
    const stints: Stint[] = data.map((d) => {
      const r = obj(d as RawObj);
      return {
        driverNumber: num(r["driver_number"]),
        stintNumber: num(r["stint_number"]),
        compound: (str(r["compound"]).toUpperCase() as TireCompound) || "MEDIUM",
        lapStart: num(r["lap_start"]),
        lapEnd: r["lap_end"] != null ? num(r["lap_end"]) : null,
        tyreAgeAtStart: num(r["tyre_age_at_start"]),
      };
    });
    const grouped = new Map<number, Stint[]>();
    for (const s of stints) {
      const list = grouped.get(s.driverNumber) ?? [];
      grouped.set(s.driverNumber, [...list, s]);
    }
    this._stints = grouped;
    const allStints = Array.from(grouped.values()).flat();
    return [{ type: "stints", payload: allStints, ts: Date.now() }];
  }

  applyOpenF1Weather(data: unknown[]): WsMessage[] {
    if (data.length === 0) return [];
    const last = obj(data[data.length - 1] as RawObj);
    this._weather = {
      date: str(last["date"]),
      airTemperature: num(last["air_temperature"]),
      trackTemperature: num(last["track_temperature"]),
      humidity: num(last["humidity"]),
      windSpeed: num(last["wind_speed"]),
      windDirection: num(last["wind_direction"]),
      rainfall: bool(last["rainfall"]),
      pressure: num(last["pressure"]),
    };
    return [{ type: "weather", payload: this._weather, ts: Date.now() }];
  }

  applyOpenF1CarData(data: unknown[]): WsMessage[] {
    const points: CarDataPoint[] = data.map((d) => {
      const r = obj(d as RawObj);
      return {
        date: str(r["date"]),
        driverNumber: num(r["driver_number"]),
        speed: num(r["speed"]),
        rpm: num(r["rpm"]),
        gear: num(r["n_gear"]),
        throttle: num(r["throttle"]),
        brake: bool(r["brake"]),
        drs: num(r["drs"]),
      };
    });
    return [{ type: "car_data", payload: points, ts: Date.now() }];
  }

  applyOpenF1Location(data: unknown[]): WsMessage[] {
    const points: LocationPoint[] = data.map((d) => {
      const r = obj(d as RawObj);
      return {
        date: str(r["date"]),
        driverNumber: num(r["driver_number"]),
        x: num(r["x"]),
        y: num(r["y"]),
        z: num(r["z"]),
      };
    });
    return [{ type: "location", payload: points, ts: Date.now() }];
  }

  // ── Builder ─────────────────────────────────────────────────────────────────

  private buildTimingTower(): DriverTiming[] {
    const result: DriverTiming[] = [];

    for (const [rn, line] of this.rawLines.entries()) {
      const driverNumber = parseInt(rn, 10);
      if (isNaN(driverNumber)) continue;

      const sectors = obj(line["Sectors"]);
      const s1 = parseSector(obj(sectors["0"]));
      const s2 = parseSector(obj(sectors["1"]));
      const s3 = parseSector(obj(sectors["2"]));

      const lastLap = obj(line["LastLapTime"]);
      const bestLap = obj(line["BestLapTime"]);

      const inPit = bool(line["InPit"]);
      const pitOut = bool(line["PitOut"]);
      const retired = bool(line["Retired"]);

      let status: DriverTiming["status"] = "on_track";
      if (retired) status = "retired";
      else if (inPit) status = "pit";
      else if (pitOut) status = "pit";

      result.push({
        driverNumber,
        position: parseInt(str(line["Position"]), 10) || 0,
        lapNumber: num(line["NumberOfLaps"]),
        gapToLeader: extractGap(line["GapToLeader"]),
        interval: extractGap(line["IntervalToPositionAhead"]),
        lastLapTime: str(lastLap["Value"]),
        bestLapTime: str(bestLap["Value"]),
        sector1: s1,
        sector2: s2,
        sector3: s3,
        isInPit: inPit,
        isPitOut: pitOut,
        status,
      });
    }

    return result.sort((a, b) => a.position - b.position);
  }

  // Broadcast full snapshot to a newly connected client
  fullSnapshot(): WsMessage[] {
    const msgs: WsMessage[] = [];
    if (this._session) msgs.push({ type: "session_info", payload: this._session, ts: Date.now() });
    const tower = this.buildTimingTower();
    if (tower.length > 0) msgs.push({ type: "timing_tower", payload: tower, ts: Date.now() });
    if (this._carPositions.size > 0) msgs.push({ type: "car_positions", payload: Array.from(this._carPositions.values()), ts: Date.now() });
    if (this._intervals.length > 0) msgs.push({ type: "intervals", payload: this._intervals, ts: Date.now() });
    const allStints = Array.from(this._stints.values()).flat();
    if (allStints.length > 0) msgs.push({ type: "stints", payload: allStints, ts: Date.now() });
    if (this._weather) msgs.push({ type: "weather", payload: this._weather, ts: Date.now() });
    if (this._raceControl.length > 0) msgs.push({ type: "race_control", payload: this._raceControl, ts: Date.now() });
    if (this._teamRadio.length > 0) msgs.push({ type: "team_radio", payload: this._teamRadio, ts: Date.now() });
    return msgs;
  }
}
