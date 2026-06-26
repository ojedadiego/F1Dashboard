"use client";

// Full implementation in issue #25.

export function StrategyPredictorWidget() {
  return (
    <Placeholder text="Strategy predictor — pit windows, undercut / overcut delta" />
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
