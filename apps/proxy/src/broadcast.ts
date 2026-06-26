import type { WebSocket } from "ws";
import type { WsMessage } from "@f1-dashboard/types";

const clients = new Set<WebSocket>();

export function registerClient(socket: WebSocket): void {
  clients.add(socket);
  console.log(`[broadcast] client connected (total: ${clients.size})`);
}

export function unregisterClient(socket: WebSocket): void {
  clients.delete(socket);
  console.log(`[broadcast] client disconnected (total: ${clients.size})`);
}

export function broadcast(messages: WsMessage[]): void {
  if (clients.size === 0 || messages.length === 0) return;
  for (const msg of messages) {
    const payload = JSON.stringify(msg);
    for (const client of clients) {
      // ReadyState 1 === OPEN
      if (client.readyState === 1) {
        client.send(payload);
      }
    }
  }
}
