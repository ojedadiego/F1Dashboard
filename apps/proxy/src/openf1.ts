import type { WsMessage } from "@f1-dashboard/types";

const BASE = "https://api.openf1.org/v1";

// Per-endpoint sliding window: track last request time (INV-006: max 1 req/s/endpoint)
const lastRequestAt = new Map<string, number>();

async function fetchEndpoint<T>(
  path: string,
  params: Record<string, string>
): Promise<T[]> {
  const now = Date.now();
  const last = lastRequestAt.get(path) ?? 0;
  const elapsed = now - last;
  if (elapsed < 1000) {
    await new Promise((r) => setTimeout(r, 1000 - elapsed));
  }
  lastRequestAt.set(path, Date.now());

  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`OpenF1 ${path} → ${res.status}`);
  return res.json() as Promise<T[]>;
}

let currentSessionKey: string | null = null;

export function setSessionKey(key: string): void {
  currentSessionKey = key;
}

type UpdateCallback = (messages: WsMessage[]) => void;

// Polls car_data and location at 1-second intervals
export function startOpenF1Poller(cb: UpdateCallback): void {
  pollLoop(cb);
}

async function pollLoop(cb: UpdateCallback): Promise<void> {
  while (true) {
    if (!currentSessionKey) {
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }

    await Promise.allSettled([
      pollCarData(cb),
      pollLocation(cb),
    ]);

    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function pollCarData(cb: UpdateCallback): Promise<void> {
  try {
    const data = await fetchEndpoint("/car_data", {
      session_key: currentSessionKey!,
    });
    cb([{ type: "car_data", payload: data, ts: Date.now() }]);
  } catch (err) {
    console.error("[openf1] car_data error:", err);
  }
}

async function pollLocation(cb: UpdateCallback): Promise<void> {
  try {
    const data = await fetchEndpoint("/location", {
      session_key: currentSessionKey!,
    });
    cb([{ type: "car_positions", payload: data, ts: Date.now() }]);
  } catch (err) {
    console.error("[openf1] location error:", err);
  }
}
