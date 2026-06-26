"use client";

import { useRaceStore } from "@/stores/race";

export function WeatherWidget() {
  const weather = useRaceStore((s) => s.weather);

  if (!weather) {
    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        color: "var(--color-text-muted)",
        fontSize: "12px",
      }}>
        No weather data
      </div>
    );
  }

  const items = [
    { label: "Track",    value: `${weather.trackTemperature.toFixed(1)}°C` },
    { label: "Air",      value: `${weather.airTemperature.toFixed(1)}°C` },
    { label: "Humidity", value: `${weather.humidity}%` },
    { label: "Wind",     value: `${weather.windSpeed.toFixed(1)} m/s` },
    { label: "Rain",     value: weather.rainfall ? "YES" : "No" },
  ];

  return (
    <div style={{
      display: "flex",
      gap: "16px",
      padding: "8px 12px",
      alignItems: "center",
      flexWrap: "wrap",
    }}>
      {items.map((item) => (
        <div key={item.label} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span style={{ fontSize: "10px", color: "var(--color-text-muted)", textTransform: "uppercase" }}>
            {item.label}
          </span>
          <span style={{
            fontWeight: 700,
            color: item.label === "Rain" && weather.rainfall ? "var(--color-tire-wet)" : "var(--color-text)",
          }}>
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}
