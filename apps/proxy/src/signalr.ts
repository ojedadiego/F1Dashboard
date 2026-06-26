import {
  HubConnectionBuilder,
  HubConnection,
  LogLevel,
} from "@microsoft/signalr";
import { inflateSync } from "zlib";
import type { WsMessage } from "@f1-dashboard/types";

const SIGNALR_URL = "https://livetiming.formula1.com/signalR";

// Topics that carry zlib-compressed payloads (base64-encoded)
const COMPRESSED_TOPICS = new Set(["CarData.z", "Position.z"]);

// Topics to subscribe to on the Streaming hub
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

type UpdateCallback = (messages: WsMessage[]) => void;

function decompress(encoded: string): unknown {
  const buf = Buffer.from(encoded, "base64");
  const raw = inflateSync(buf);
  return JSON.parse(raw.toString("utf8"));
}

function parseCarDataZ(raw: unknown): WsMessage | null {
  // Placeholder — full parser implemented in issue #13
  return {
    type: "car_data",
    payload: raw,
    ts: Date.now(),
  };
}

function parsePositionZ(raw: unknown): WsMessage | null {
  // Placeholder — full parser implemented in issue #13
  return {
    type: "car_positions",
    payload: raw,
    ts: Date.now(),
  };
}

function parseTimingData(data: unknown): WsMessage | null {
  // Placeholder — full parser implemented in issue #13
  return {
    type: "timing_tower",
    payload: data,
    ts: Date.now(),
  };
}

function parseRaceControl(data: unknown): WsMessage | null {
  return {
    type: "race_control",
    payload: data,
    ts: Date.now(),
  };
}

function parseTeamRadio(data: unknown): WsMessage | null {
  return {
    type: "team_radio",
    payload: data,
    ts: Date.now(),
  };
}

function dispatchTopic(
  topic: string,
  data: unknown,
  cb: UpdateCallback
): void {
  let msg: WsMessage | null = null;

  if (COMPRESSED_TOPICS.has(topic) && typeof data === "string") {
    const decompressed = decompress(data);
    if (topic === "CarData.z") msg = parseCarDataZ(decompressed);
    if (topic === "Position.z") msg = parsePositionZ(decompressed);
  } else if (topic === "TimingData") {
    msg = parseTimingData(data);
  } else if (topic === "RaceControlMessages") {
    msg = parseRaceControl(data);
  } else if (topic === "TeamRadio") {
    msg = parseTeamRadio(data);
  }

  if (msg) cb([msg]);
}

function buildConnection(): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(SIGNALR_URL)
    .withAutomaticReconnect({
      nextRetryDelayInMilliseconds(ctx) {
        // Exponential backoff: 1s, 2s, 4s, 8s … capped at 30s (INV-002)
        const delay = Math.min(1000 * 2 ** ctx.previousRetryCount, 30_000);
        const jitter = Math.random() * 500;
        return delay + jitter;
      },
    })
    .configureLogging(LogLevel.Warning)
    .build();
}

export async function startSignalR(cb: UpdateCallback): Promise<void> {
  const conn = buildConnection();

  conn.on("Streaming", (topic: string, data: unknown) => {
    dispatchTopic(topic, data, cb);
  });

  conn.onreconnecting(() =>
    console.log("[signalr] reconnecting…")
  );
  conn.onreconnected(() => {
    console.log("[signalr] reconnected");
    subscribeTopics(conn);
  });
  conn.onclose(() =>
    console.warn("[signalr] connection closed — will retry")
  );

  try {
    await conn.start();
    console.log("[signalr] connected");
    await subscribeTopics(conn);
  } catch (err) {
    console.error("[signalr] initial connection failed:", err);
  }
}

async function subscribeTopics(conn: HubConnection): Promise<void> {
  await conn.invoke("Subscribe", TOPICS);
  console.log("[signalr] subscribed to topics:", TOPICS.join(", "));
}
