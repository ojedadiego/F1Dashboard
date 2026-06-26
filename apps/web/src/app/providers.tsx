"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { useRaceStore } from "@/stores/race";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 2,
    },
  },
});

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <WebSocketProvider>{children}</WebSocketProvider>
    </QueryClientProvider>
  );
}

const PROXY_URL =
  process.env.NEXT_PUBLIC_PROXY_WS_URL ?? "ws://localhost:8080";

function WebSocketProvider({ children }: { children: ReactNode }) {
  const wsRef = useRef<WebSocket | null>(null);
  const retryCountRef = useRef(0);
  const applyMessage = useRaceStore((s) => s.applyMessage);

  useEffect(() => {
    function connect() {
      const ws = new WebSocket(PROXY_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("[ws] connected");
        retryCountRef.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string);
          applyMessage(msg);
        } catch {
          // malformed message — ignore
        }
      };

      ws.onerror = (e) => console.warn("[ws] error", e);

      // INV-002: exponential backoff reconnect
      ws.onclose = () => {
        const delay = Math.min(
          1000 * 2 ** retryCountRef.current,
          30_000
        );
        const jitter = Math.random() * 500;
        retryCountRef.current += 1;
        console.log(`[ws] closed — reconnecting in ${Math.round(delay + jitter)}ms`);
        setTimeout(connect, delay + jitter);
      };
    }

    connect();

    return () => {
      wsRef.current?.close();
    };
  }, [applyMessage]);

  return <>{children}</>;
}
