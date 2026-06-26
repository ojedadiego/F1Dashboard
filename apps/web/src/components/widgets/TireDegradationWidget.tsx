"use client";

// Full implementation in issue #23.

export function TireDegradationWidget() {
  return (
    <Placeholder text="Tire degradation curves — lap time vs. tire age per stint" />
  );
}

function Placeholder({ text }: { text: string }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: "100%",
      color: "var(--color-text-muted)",
      fontSize: "12px",
    }}>
      {text}
    </div>
  );
}
