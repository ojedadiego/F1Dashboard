# F1 Dashboard

A real-time Formula 1 race dashboard that provides live timing, telemetry, strategy analysis,
and team radio during race sessions — built entirely on free data sources and surpassing
existing community tools like f1-dash in depth and customizability.

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend framework | Next.js 14 (App Router), TypeScript |
| Track map | PixiJS 8 (WebGL canvas) |
| Charts | Recharts |
| State | Zustand |
| Data fetching | TanStack Query v5 |
| Drag-and-drop | dnd-kit |
| Backend runtime | Node.js 24 |
| Real-time transport | WebSocket (ws library) |
| F1 live feed | F1 SignalR (`livetiming.formula1.com/signalR`) |
| Telemetry supplement | OpenF1 API (`api.openf1.org/v1`) |
| Season data | Jolpica API (`api.jolpi.ca/ergast`) |
| Monorepo | npm workspaces |
| Hosting (frontend) | Vercel |
| Hosting (proxy) | Railway free tier |

## Package Structure

```
f1-dashboard/
├── CLAUDE.md
├── package.json              # npm workspaces root
├── .gitignore
├── apps/
│   ├── web/                  # Next.js 14 frontend
│   │   ├── src/
│   │   │   ├── app/          # App Router pages and layouts
│   │   │   ├── components/
│   │   │   │   ├── widgets/  # Individual dashboard widgets
│   │   │   │   ├── track/    # PixiJS track map component
│   │   │   │   └── layout/   # Drag-drop grid shell
│   │   │   ├── stores/       # Zustand stores (one per domain)
│   │   │   ├── hooks/        # TanStack Query hooks + WebSocket hook
│   │   │   └── lib/          # Pure utilities (no React)
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── proxy/                # Node.js WebSocket proxy
│       ├── src/
│       │   ├── index.ts      # Entry point, WebSocket server
│       │   ├── signalr.ts    # F1 SignalR client + parser
│       │   ├── openf1.ts     # OpenF1 polling (car_data, location)
│       │   ├── merger.ts     # Merge SignalR + OpenF1 into unified state
│       │   └── broadcast.ts  # Broadcast to connected WS clients
│       ├── package.json
│       └── tsconfig.json
└── packages/
    └── types/                # Shared TypeScript types (no runtime code)
        ├── src/index.ts
        └── package.json
```

## Build & Run Commands

```bash
# Install all workspaces
npm install

# Dev (run both concurrently from root)
npm run dev

# Frontend only
npm run dev -w apps/web

# Proxy only
npm run dev -w apps/proxy

# Type check all
npm run typecheck

# Build all
npm run build
```

## Architecture Rules

- **State ownership**: All live race state lives in Zustand stores. TanStack Query handles
  non-real-time data (season schedule, driver roster). Never use `useState` for shared state.
- **Data flow**: `SignalR → proxy → WebSocket → Zustand store → components`. No component
  may fetch race data directly; everything goes through the proxy WebSocket.
- **PixiJS isolation**: The track map runs in its own `<canvas>` element managed by PixiJS.
  React never touches the canvas DOM node after mount. State flows in one direction: Zustand
  store → PixiJS update function, never the reverse.
- **Widget system**: Each widget is a self-contained React component that reads from Zustand.
  Widgets have no props; they subscribe to exactly the store slices they need.
- **No direct F1 API calls from client**: The browser never contacts livetiming.formula1.com
  directly. All live data goes through the proxy server (INV-001).

## System-Wide Invariants

- **INV-001** No F1 API credentials or live feed URLs in the client bundle. All SignalR
  communication is proxy-only.
- **INV-002** The WebSocket client must reconnect automatically with exponential backoff
  (base 1s, max 30s, jitter). Never show a broken state silently.
- **INV-003** All real-time state mutations originate from the proxy WebSocket message;
  the client never locally mutates timing data to "predict" server state.
- **INV-004** Widget layout (position, size, visible set) must be saved to localStorage
  on every change and restored on page load without a flash of default layout.
- **INV-005** PixiJS render loop runs exclusively in `requestAnimationFrame`; it must
  never be called synchronously from React renders or Zustand subscribers.
- **INV-006** OpenF1 polling must not exceed 1 request/second per endpoint; use a
  sliding-window rate limiter in the proxy, not client-side.

## Code Style (Carmack Principles)

- Flat, linear, explicit. No deep inheritance, no magic.
- Prefer reading top-to-bottom without jumping between files.
- Name things for what they hold, not what they do (e.g., `timingTower` not `useTimingTower`
  for the Zustand slice).
- No barrel `index.ts` re-exports — import from the actual file.
- Max function length: 60 lines. Split at the seam, not arbitrarily.
- Comments only when the **why** is non-obvious. Never explain what the code does.

## Data Sources Reference

### F1 SignalR (primary live feed)
- URL: `https://livetiming.formula1.com/signalR`
- Hub: `Streaming`
- Topics: `TimingData`, `TimingAppData`, `TimingStats`, `TrackStatus`, `SessionInfo`,
  `RaceControlMessages`, `TeamRadio`, `CarData.z`, `Position.z`
- Note: `CarData.z` and `Position.z` are zlib-compressed JSON, must decompress before parse.

### OpenF1 API (telemetry supplement)
- Base: `https://api.openf1.org/v1`
- Used endpoints: `/car_data`, `/location`, `/laps`, `/stints`, `/pit`, `/intervals`,
  `/race_control`, `/team_radio`, `/weather`, `/drivers`, `/sessions`
- Rate limit: 1 req/s per endpoint (INV-006)

### Jolpica (season/historical)
- Base: `https://api.jolpi.ca/ergast/f1`
- Used for: season schedule, driver list, constructor standings, results

## Widget Catalog (v1.0)

| Widget | Data source | Key feature |
|---|---|---|
| TimingTower | SignalR TimingData | Position, gap, S1/S2/S3 with mini-sector colors |
| TrackMap | SignalR Position.z | Animated car positions, PixiJS WebGL |
| TelemetryOverlay | OpenF1 car_data + location | Speed/throttle/brake vs. track distance, 2-driver overlay |
| TireDegradation | OpenF1 laps + stints | Lap time vs. tire age per compound per driver |
| BattleRadar | SignalR intervals | Auto-detected within-2s battles, DRS indicator |
| StrategyPredictor | SignalR + stints | Pit window estimate, undercut delta |
| TeamRadio | SignalR TeamRadio | Audio feed + Web Speech API transcription |
| WeatherPanel | OpenF1 weather | Track/air temp, rainfall, wind |
| RaceControl | SignalR RaceControlMessages | Flags, SC/VSC, incidents |

## Issues Reference

Epics:
- #1 Epic: Infrastructure & Data Pipeline
- #2 Epic: Core Layout System
- #3 Epic: Timing Tower
- #4 Epic: Track Map
- #5 Epic: Telemetry Overlay
- #6 Epic: Analysis Widgets (Tire Degradation, Battle Radar, Strategy)
- #7 Epic: Team Radio
- #8 Epic: Polish & UX

Full issue list: see GitHub Issues on this repo.

## Implementation Order

1. **Infrastructure** — monorepo wiring, shared types, proxy skeleton, CI (#9–12)
2. **Proxy: SignalR** — connect, parse, broadcast TimingData (#13)
3. **Proxy: OpenF1** — polling, rate limiter, merge with SignalR state (#14)
4. **Frontend shell** — Next.js, Zustand stores, WebSocket client hook (#15–16)
5. **Timing Tower widget** — position, gap, sector times, mini-sector colors (#17–18)
6. **Track Map widget** — PixiJS canvas, car positions, circuit outlines (#19–20)
7. **Telemetry Overlay widget** — driver picker, distance-aligned traces (#21–22)
8. **Tire Degradation widget** — stint grouping, curve fitting (#23)
9. **Battle Radar widget** — proximity detection, auto-surface (#24)
10. **Strategy Predictor widget** — pit window logic (#25)
11. **Team Radio widget** — audio + transcription (#26–27)
12. **Drag-drop layout** — dnd-kit grid, localStorage persistence (#28–29)
13. **Polish** — dark theme tokens, session selector, loading states (#30–32)
