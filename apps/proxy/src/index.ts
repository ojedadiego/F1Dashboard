import { WebSocketServer } from "ws";
import { RaceStateManager } from "./state.js";
import { startSignalR } from "./signalr.js";
import { startOpenF1Poller, startManagementServer } from "./openf1.js";
import { broadcast, registerClient, unregisterClient } from "./broadcast.js";

const WS_PORT = Number(process.env.PORT ?? 8080);
const MGMT_PORT = Number(process.env.MGMT_PORT ?? 8081);

const state = new RaceStateManager();
const wss = new WebSocketServer({ port: WS_PORT });

wss.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`[proxy] Port ${WS_PORT} is already in use. Kill the existing process or set PORT=<other>.`);
    process.exit(1);
  }
  throw err;
});

wss.on("listening", () => {
  console.log(`[proxy] WebSocket server on ws://localhost:${WS_PORT}`);
});

wss.on("connection", (socket) => {
  registerClient(socket);

  // Send full snapshot to newly connected client (INV-004 analogue for server)
  const snapshot = state.fullSnapshot();
  snapshot.forEach((msg) => socket.send(JSON.stringify(msg)));
  socket.send(JSON.stringify({ type: "connected", payload: null, ts: Date.now() }));

  socket.on("close", () => unregisterClient(socket));
  socket.on("error", (err) => {
    console.error("[proxy] client error:", err.message);
    unregisterClient(socket);
  });
});

// Both sources feed into the same broadcast channel
startSignalR(state, broadcast);
startOpenF1Poller(state, broadcast);
startManagementServer(state, MGMT_PORT);
