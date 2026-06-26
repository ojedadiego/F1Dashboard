import { WebSocketServer } from "ws";
import { startSignalR } from "./signalr.js";
import { startOpenF1Poller } from "./openf1.js";
import { broadcast, registerClient, unregisterClient } from "./broadcast.js";
import { mergeState } from "./merger.js";

const PORT = Number(process.env.PORT ?? 8080);

const wss = new WebSocketServer({ port: PORT });

wss.on("listening", () => {
  console.log(`[proxy] WebSocket server listening on ws://localhost:${PORT}`);
});

wss.on("connection", (socket) => {
  registerClient(socket);
  socket.send(JSON.stringify({ type: "connected", payload: null, ts: Date.now() }));
  socket.on("close", () => unregisterClient(socket));
  socket.on("error", (err) => {
    console.error("[proxy] client socket error:", err.message);
    unregisterClient(socket);
  });
});

// SignalR emits partial state updates → merger combines → broadcast sends
startSignalR((update) => {
  const state = mergeState("signalr", update);
  broadcast(state);
});

// OpenF1 poller emits telemetry updates (car_data, location)
startOpenF1Poller((update) => {
  const state = mergeState("openf1", update);
  broadcast(state);
});
