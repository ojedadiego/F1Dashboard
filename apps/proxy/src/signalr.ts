import {
  HubConnectionBuilder,
  HubConnection,
  LogLevel,
} from "@microsoft/signalr";
import { inflateSync } from "node:zlib";
import type { RaceStateManager } from "./state.js";

const SIGNALR_URL = "https://livetiming.formula1.com/signalR";

const TOPICS = [
  "TimingData",
  "TimingAppData",
  "TimingStats",
  "TrackStatus",
  "SessionInfo",
  "RaceControlMessages",
  "TeamRadio",
  "CarData.z",
  "Position.z",
];

const COMPRESSED = new Set(["CarData.z", "Position.z"]);

function decompress(encoded: string): unknown {
  const buf = Buffer.from(encoded, "base64");
  const raw = inflateSync(buf);
  return JSON.parse(raw.toString("utf8")) as unknown;
}

type BroadcastFn = (messages: ReturnType<RaceStateManager["fullSnapshot"]>) => void;

function dispatch(
  topic: string,
  data: unknown,
  state: RaceStateManager,
  broadcast: BroadcastFn
): void {
  let messages: ReturnType<RaceStateManager["fullSnapshot"]> = [];

  try {
    const payload = COMPRESSED.has(topic) && typeof data === "string"
      ? decompress(data)
      : data;

    switch (topic) {
      case "TimingData":
        messages = state.applyTimingData(payload);
        break;
      case "TimingAppData":
        messages = state.applyTimingAppData(payload);
        break;
      case "Position.z":
        messages = state.applyPositionZ(payload);
        break;
      case "CarData.z":
        messages = state.applyCarDataZ(payload);
        break;
      case "RaceControlMessages":
        messages = state.applyRaceControl(payload);
        break;
      case "TeamRadio":
        messages = state.applyTeamRadio(payload);
        break;
      case "SessionInfo":
        messages = state.applySessionInfo(payload);
        break;
      default:
        // TrackStatus, TimingStats — not yet consumed
        break;
    }
  } catch (err) {
    console.error(`[signalr] error processing topic ${topic}:`, err);
    return;
  }

  if (messages.length > 0) broadcast(messages);
}

function buildConnection(): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(SIGNALR_URL)
    .withAutomaticReconnect({
      nextRetryDelayInMilliseconds(ctx) {
        // INV-002: exponential backoff, base 1s, cap 30s, jitter
        const delay = Math.min(1000 * 2 ** ctx.previousRetryCount, 30_000);
        return delay + Math.random() * 500;
      },
    })
    .configureLogging(LogLevel.Warning)
    .build();
}

export async function startSignalR(
  state: RaceStateManager,
  broadcast: BroadcastFn
): Promise<void> {
  const conn = buildConnection();

  conn.on("Streaming", (topic: string, data: unknown) => {
    dispatch(topic, data, state, broadcast);
  });

  // Some F1 timing versions use lowercase
  conn.on("streaming", (topic: string, data: unknown) => {
    dispatch(topic, data, state, broadcast);
  });

  conn.onreconnecting(() => console.log("[signalr] reconnecting…"));
  conn.onreconnected(async () => {
    console.log("[signalr] reconnected — re-subscribing");
    await subscribe(conn);
  });
  conn.onclose(() => console.warn("[signalr] connection closed"));

  try {
    await conn.start();
    console.log("[signalr] connected");
    await subscribe(conn);
  } catch (err) {
    console.error("[signalr] initial connection failed:", err);
    // Will retry via withAutomaticReconnect
  }
}

async function subscribe(conn: HubConnection): Promise<void> {
  try {
    await conn.invoke("Subscribe", TOPICS);
    console.log("[signalr] subscribed:", TOPICS.join(", "));
  } catch (err) {
    console.error("[signalr] subscribe failed:", err);
  }
}
