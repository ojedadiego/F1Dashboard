import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { RaceStateManager } from "./state.js";

const BASE = "https://api.openf1.org/v1";

// ─── Rate limiter (INV-006: max 1 req/s per endpoint) ────────────────────────

const lastRequestAt = new Map<string, number>();

async function fetchEndpoint<T>(path: string, params: Record<string, string> = {}): Promise<T[]> {
  const now = Date.now();
  const last = lastRequestAt.get(path) ?? 0;
  const wait = 1000 - (now - last);
  if (wait > 0) await sleep(wait);
  lastRequestAt.set(path, Date.now());

  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url.toString(), {
    headers: { "Accept": "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`OpenF1 ${path} → HTTP ${res.status}`);
  return res.json() as Promise<T[]>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// ─── Session detection ────────────────────────────────────────────────────────

interface RawSession {
  session_key: number;
  session_name: string;
  session_type: string;
  date_start: string;
  date_end: string;
  circuit_short_name: string;
  country_name: string;
  meeting_key: number;
  year: number;
  location: string;
}

async function detectCurrentSession(): Promise<RawSession | null> {
  try {
    // Try "latest" session first
    const sessions = await fetchEndpoint<RawSession>("/sessions", { session_key: "latest" });
    if (sessions.length > 0) return sessions[sessions.length - 1] ?? null;
  } catch (err) {
    console.error("[openf1] session detection failed:", err);
  }
  return null;
}

// ─── Incremental fetch (only records newer than lastSeen) ─────────────────────

const lastSeenAt = new Map<string, string>(); // endpoint path → ISO datetime

async function fetchIncremental<T>(path: string, sessionKey: string): Promise<T[]> {
  const params: Record<string, string> = { session_key: sessionKey };
  const last = lastSeenAt.get(path);
  if (last) params["date>"] = last;

  const data = await fetchEndpoint<T>(path, params);

  if (data.length > 0) {
    const lastItem = data[data.length - 1] as Record<string, unknown>;
    const date = String(lastItem["date"] ?? lastItem["Date"] ?? "");
    if (date) lastSeenAt.set(path, date);
  }
  return data;
}

// ─── Polling loop ─────────────────────────────────────────────────────────────

type BroadcastFn = (msgs: ReturnType<RaceStateManager["fullSnapshot"]>) => void;

export async function startOpenF1Poller(
  state: RaceStateManager,
  broadcast: BroadcastFn
): Promise<void> {
  // Auto-detect session on startup
  console.log("[openf1] detecting current session…");
  const session = await detectCurrentSession();
  if (session) {
    state.sessionKey = String(session.session_key);
    console.log(`[openf1] active session: ${session.session_key} — ${session.session_name} (${session.circuit_short_name})`);
  } else {
    console.warn("[openf1] no active session found — will retry");
  }

  // Poll loop
  void pollLoop(state, broadcast);
}

async function pollLoop(state: RaceStateManager, broadcast: BroadcastFn): Promise<void> {
  while (true) {
    if (!state.sessionKey) {
      await sleep(5000);
      const session = await detectCurrentSession();
      if (session) {
        state.sessionKey = String(session.session_key);
        lastSeenAt.clear();
        console.log(`[openf1] session acquired: ${state.sessionKey}`);
      }
      continue;
    }

    const sk = state.sessionKey;

    await Promise.allSettled([
      poll("/car_data",  sk, (d) => broadcast(state.applyOpenF1CarData(d))),
      poll("/location",  sk, (d) => broadcast(state.applyOpenF1Location(d))),
      poll("/intervals", sk, (d) => broadcast(state.applyOpenF1Intervals(d))),
      poll("/stints",    sk, (d) => broadcast(state.applyOpenF1Stints(d))),
      poll("/weather",   sk, (d) => broadcast(state.applyOpenF1Weather(d))),
    ]);

    await sleep(1000);
  }
}

async function poll(
  path: string,
  sessionKey: string,
  apply: (data: unknown[]) => void
): Promise<void> {
  try {
    const data = await fetchIncremental<unknown>(path, sessionKey);
    if (data.length > 0) apply(data);
  } catch (err) {
    console.error(`[openf1] poll error ${path}:`, (err as Error).message);
  }
}

// ─── HTTP management API ──────────────────────────────────────────────────────

export function startManagementServer(state: RaceStateManager, port: number): void {
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "application/json");

    if (req.method === "GET" && req.url === "/session") {
      res.end(JSON.stringify({ sessionKey: state.sessionKey }));
      return;
    }

    const match = req.url?.match(/^\/session\/(\d+)$/);
    if (req.method === "POST" && match) {
      state.sessionKey = match[1] ?? null;
      lastSeenAt.clear();
      console.log(`[mgmt] switched session to ${state.sessionKey}`);
      res.end(JSON.stringify({ ok: true, sessionKey: state.sessionKey }));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ error: "not found" }));
  });

  server.listen(port, () => {
    console.log(`[mgmt] HTTP API listening on http://localhost:${port}`);
  });
}
