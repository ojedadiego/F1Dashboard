// F1 live timing uses classic ASP.NET SignalR (not ASP.NET Core SignalR).
// The @microsoft/signalr package targets Core, which uses a different negotiate
// format and gets rejected. We implement the classic protocol directly over WebSocket.
//
// Protocol:
//  1. GET /signalR/negotiate?clientProtocol=1.5&... → receive ConnectionToken
//  2. Connect WSS to /signalR/connect?transport=webSockets&connectionToken=...
//  3. Send Subscribe hub invocation
//  4. Receive messages: { M: [{ H, M: "feed", A: [topic, data] }] }

import { WebSocket as NodeWebSocket } from "ws";
import { inflateSync } from "node:zlib";
import type { RaceStateManager } from "./state.js";

const BASE_URL = "https://livetiming.formula1.com/signalR";
const WSS_URL  = "wss://livetiming.formula1.com/signalR";

const TOPICS = [
  "TimingData",
  "TimingAppData",
  "TrackStatus",
  "SessionInfo",
  "RaceControlMessages",
  "TeamRadio",
  "CarData.z",
  "Position.z",
];

const COMPRESSED = new Set(["CarData.z", "Position.z"]);

const HEADERS = {
  "User-Agent": "BestHTTP",
  "Accept-Encoding": "gzip, identity",
  "Accept": "application/json",
};

type BroadcastFn = (msgs: ReturnType<RaceStateManager["fullSnapshot"]>) => void;

function decompress(encoded: string): unknown {
  const buf = Buffer.from(encoded, "base64");
  return JSON.parse(inflateSync(buf).toString("utf8")) as unknown;
}

// ─── Negotiate ────────────────────────────────────────────────────────────────

interface NegotiateResult {
  ConnectionToken: string;
  ConnectionId: string;
}

async function negotiate(): Promise<string> {
  const connectionData = JSON.stringify([{ name: "Streaming" }]);
  const params = new URLSearchParams({
    clientProtocol: "1.5",
    transport: "webSockets",
    connectionData,
  });
  const url = `${BASE_URL}/negotiate?${params.toString()}`;

  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`negotiate HTTP ${res.status}: ${await res.text()}`);

  const data = (await res.json()) as NegotiateResult;
  if (!data.ConnectionToken) throw new Error("negotiate: no ConnectionToken in response");
  return data.ConnectionToken;
}

// ─── Subscribe message ────────────────────────────────────────────────────────

function makeSubscribeMessage(): string {
  return JSON.stringify({ H: "Streaming", M: "Subscribe", A: [TOPICS], I: 1 });
}

// ─── Dispatch incoming hub messages ──────────────────────────────────────────

function dispatch(
  topic: string,
  data: unknown,
  state: RaceStateManager,
  broadcast: BroadcastFn
): void {
  try {
    const payload =
      COMPRESSED.has(topic) && typeof data === "string" ? decompress(data) : data;

    let messages: ReturnType<RaceStateManager["fullSnapshot"]> = [];

    switch (topic) {
      case "TimingData":        messages = state.applyTimingData(payload);    break;
      case "TimingAppData":     messages = state.applyTimingAppData(payload); break;
      case "Position.z":        messages = state.applyPositionZ(payload);     break;
      case "CarData.z":         messages = state.applyCarDataZ(payload);      break;
      case "RaceControlMessages": messages = state.applyRaceControl(payload); break;
      case "TeamRadio":         messages = state.applyTeamRadio(payload);     break;
      case "SessionInfo":       messages = state.applySessionInfo(payload);   break;
      default: break;
    }

    if (messages.length > 0) broadcast(messages);
  } catch (err) {
    console.error(`[signalr] dispatch error for ${topic}:`, (err as Error).message);
  }
}

// ─── Hub message parser ───────────────────────────────────────────────────────

interface HubInvocation {
  H: string;
  M: string;
  A: unknown[];
}

interface ServerMessage {
  C?: string;   // cursor
  M?: HubInvocation[];
  I?: string;   // invocation ID (response to client call)
  R?: unknown;  // return value
}

function handleMessage(
  raw: string,
  state: RaceStateManager,
  broadcast: BroadcastFn
): void {
  if (!raw || raw.trim() === "{}") return; // keepalive

  let msg: ServerMessage;
  try {
    msg = JSON.parse(raw) as ServerMessage;
  } catch {
    return; // malformed
  }

  if (!msg.M || msg.M.length === 0) return;

  for (const invocation of msg.M) {
    // The classic ASP.NET SignalR hub method is "feed"
    if (invocation.M === "feed" && Array.isArray(invocation.A) && invocation.A.length >= 2) {
      const topic = invocation.A[0] as string;
      const data  = invocation.A[1];
      dispatch(topic, data, state, broadcast);
    }
  }
}

// ─── Connection loop ──────────────────────────────────────────────────────────

export async function startSignalR(
  state: RaceStateManager,
  broadcast: BroadcastFn
): Promise<void> {
  let retryCount = 0;

  async function connect(): Promise<void> {
    try {
      console.log("[signalr] negotiating…");
      const token = await negotiate();

      const connectionData = JSON.stringify([{ name: "Streaming" }]);
      const params = new URLSearchParams({
        transport: "webSockets",
        clientProtocol: "1.5",
        connectionToken: token,
        connectionData,
      });
      const wsUrl = `${WSS_URL}/connect?${params.toString()}`;

      const ws = new NodeWebSocket(wsUrl, { headers: HEADERS });

      ws.on("open", () => {
        console.log("[signalr] connected — subscribing to topics");
        retryCount = 0;
        ws.send(makeSubscribeMessage());
      });

      ws.on("message", (raw: Buffer | string) => {
        handleMessage(raw.toString(), state, broadcast);
      });

      ws.on("error", (err) => {
        console.error("[signalr] ws error:", err.message);
      });

      ws.on("close", (code, reason) => {
        console.warn(`[signalr] closed (${code} ${reason.toString()}) — reconnecting`);
        scheduleReconnect();
      });
    } catch (err) {
      console.error("[signalr] connection failed:", (err as Error).message);
      scheduleReconnect();
    }
  }

  function scheduleReconnect(): void {
    // INV-002: exponential backoff, base 1s, cap 30s, jitter
    const delay = Math.min(1000 * 2 ** retryCount, 30_000) + Math.random() * 500;
    retryCount++;
    console.log(`[signalr] retry in ${Math.round(delay)}ms (attempt ${retryCount})`);
    setTimeout(() => { void connect(); }, delay);
  }

  await connect();
}
