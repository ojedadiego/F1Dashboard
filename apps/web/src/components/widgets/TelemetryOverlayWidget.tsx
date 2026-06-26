"use client";

// Full implementation in issue #21 / #22.
// Stub shows placeholder until telemetry traces are computed from car_data + location.

export function TelemetryOverlayWidget() {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: "100%",
      color: "var(--color-text-muted)",
      fontSize: "12px",
      flexDirection: "column",
      gap: "8px",
    }}>
      <span>Telemetry Overlay</span>
      <span style={{ fontSize: "10px" }}>
        Select two drivers to compare speed / throttle / brake
      </span>
    </div>
  );
}
