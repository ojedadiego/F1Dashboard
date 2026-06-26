import type { WsMessage } from "@f1-dashboard/types";

// The merger's job is simple for now: pass messages through.
// As the project grows, this is where we deduplicate, merge SignalR timing
// with OpenF1 telemetry into unified driver objects, and throttle noisy topics.

type Source = "signalr" | "openf1";

export function mergeState(
  _source: Source,
  messages: WsMessage[]
): WsMessage[] {
  // Placeholder: passthrough. Full merge logic added in issue #14.
  return messages;
}
