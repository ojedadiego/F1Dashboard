"use client";

// INV-005: PixiJS runs exclusively in its own ticker. React never calls PixiJS
// rendering functions. Position updates flow: carPositions state → positionsRef → ticker.

import { useEffect, useRef } from "react";
import { useRaceStore } from "@/stores/race";
import type { CarPosition } from "@f1-dashboard/types";

function normalize(v: number, min: number, max: number, outMin: number, outMax: number): number {
  if (max === min) return (outMin + outMax) / 2;
  return outMin + ((v - min) / (max - min)) * (outMax - outMin);
}

interface Bounds { minX: number; maxX: number; minY: number; maxY: number }
interface PixiRefs {
  app: import("pixi.js").Application;
  carMap: Map<number, import("pixi.js").Container>;
}

export function TrackMapWidget() {
  const containerRef = useRef<HTMLDivElement>(null);
  const positionsRef = useRef<CarPosition[]>([]);
  const trackPointsRef = useRef<{ x: number; y: number }[]>([]);
  const boundsRef = useRef<Bounds>({ minX: 0, maxX: 1, minY: 0, maxY: 1 });
  const pixiRef = useRef<PixiRefs | null>(null);

  // Sync positions into ref on every store change (INV-005: no PixiJS calls here)
  const carPositions = useRaceStore((s) => s.carPositions);
  useEffect(() => {
    positionsRef.current = carPositions;

    // Accumulate track outline points
    for (const p of carPositions) {
      trackPointsRef.current.push({ x: p.x, y: p.y });
    }
    if (trackPointsRef.current.length > 5000) {
      trackPointsRef.current = trackPointsRef.current.slice(-5000);
    }

    const pts = trackPointsRef.current;
    if (pts.length > 0) {
      boundsRef.current = {
        minX: Math.min(...pts.map((p) => p.x)),
        maxX: Math.max(...pts.map((p) => p.x)),
        minY: Math.min(...pts.map((p) => p.y)),
        maxY: Math.max(...pts.map((p) => p.y)),
      };
    }
  }, [carPositions]);

  // PixiJS lifecycle — runs once on mount (INV-005)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let destroyed = false;

    async function init() {
      const { Application, Graphics, Container, Text } = await import("pixi.js");
      if (destroyed) return;

      const app = new Application();
      await app.init({ background: 0x0a0a0f, resizeTo: el!, antialias: true });
      if (destroyed) { app.destroy(true); return; }

      el!.appendChild(app.canvas as HTMLCanvasElement);

      const trackGfx = new Graphics();
      app.stage.addChild(trackGfx);

      const carsLayer = new Container();
      app.stage.addChild(carsLayer);

      const carMap = new Map<number, InstanceType<typeof Container>>();

      let tickCount = 0;

      app.ticker.add(() => {
        tickCount++;
        const positions = positionsRef.current;
        const bounds = boundsRef.current;
        const w = app.screen.width;
        const h = app.screen.height;
        const PAD = 20;

        // Redraw track outline every ~30 frames
        if (tickCount % 30 === 0) {
          trackGfx.clear();
          const pts = trackPointsRef.current;
          if (pts.length > 2) {
            for (let i = 1; i < pts.length; i++) {
              trackGfx.moveTo(
                normalize(pts[i - 1]!.x, bounds.minX, bounds.maxX, PAD, w - PAD),
                normalize(pts[i - 1]!.y, bounds.minY, bounds.maxY, PAD, h - PAD)
              );
              trackGfx.lineTo(
                normalize(pts[i]!.x, bounds.minX, bounds.maxX, PAD, w - PAD),
                normalize(pts[i]!.y, bounds.minY, bounds.maxY, PAD, h - PAD)
              );
            }
            trackGfx.stroke({ width: 1.5, color: 0x2a2a3a });
          }
        }

        // Update car markers
        const seen = new Set<number>();
        for (const pos of positions) {
          seen.add(pos.driverNumber);
          const cx = normalize(pos.x, bounds.minX, bounds.maxX, PAD, w - PAD);
          const cy = normalize(pos.y, bounds.minY, bounds.maxY, PAD, h - PAD);

          let car = carMap.get(pos.driverNumber);
          if (!car) {
            car = new Container();
            const dot = new Graphics();
            dot.circle(0, 0, 5).fill({ color: 0xffffff });
            const label = new Text({
              text: String(pos.driverNumber),
              style: { fontSize: 8, fill: 0xe8e8f0, fontFamily: "monospace" },
            });
            label.x = 7;
            label.y = -5;
            car.addChild(dot);
            car.addChild(label);
            carsLayer.addChild(car);
            carMap.set(pos.driverNumber, car);
          }
          car.x = cx;
          car.y = cy;
        }

        // Remove stale car markers
        for (const [dn, marker] of carMap.entries()) {
          if (!seen.has(dn)) {
            carsLayer.removeChild(marker);
            marker.destroy();
            carMap.delete(dn);
          }
        }
      });

      pixiRef.current = { app, carMap };
    }

    init().catch(console.error);

    return () => {
      destroyed = true;
      pixiRef.current?.app.destroy(true);
      pixiRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%", overflow: "hidden", position: "relative" }}
    />
  );
}
