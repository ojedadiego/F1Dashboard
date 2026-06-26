"use client";

import { useRaceStore } from "@/stores/race";
import { useEffect, useRef } from "react";
import type { TeamRadioMessage } from "@f1-dashboard/types";

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}
interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}
interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative;
}
interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  start(): void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

// Transcription via Web Speech API — runs in browser, no cost (INV-001 compliant).
// Only browsers supporting SpeechRecognition will get transcripts.
function transcribeAudio(url: string, onResult: (text: string) => void): void {
  const audio = new Audio(url);
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  const SpeechRecognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;

  if (!SpeechRecognition) return;

  const recognition = new SpeechRecognition();
  recognition.lang = "en-GB";
  recognition.interimResults = false;
  recognition.onresult = (e: SpeechRecognitionEvent) => {
    const parts: string[] = [];
    for (let i = 0; i < e.results.length; i++) {
      parts.push(e.results[i]?.[0]?.transcript ?? "");
    }
    onResult(parts.join(" "));
  };

  audio.play().then(() => recognition.start()).catch(() => {/* user gesture required */});
}

export function TeamRadioWidget() {
  const messages = useRaceStore((s) => s.teamRadio);
  const transcriptsRef = useRef<Map<string, string>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages.length]);

  if (messages.length === 0) {
    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        color: "var(--color-text-muted)",
        fontSize: "12px",
      }}>
        Waiting for team radio…
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ overflowY: "auto", height: "100%", padding: "6px 8px", display: "flex", flexDirection: "column", gap: "4px" }}
    >
      {messages.map((m) => (
        <RadioEntry
          key={m.date}
          message={m}
          transcript={transcriptsRef.current.get(m.date)}
          onTranscript={(t) => {
            transcriptsRef.current.set(m.date, t);
          }}
        />
      ))}
    </div>
  );
}

function RadioEntry({
  message,
  transcript,
  onTranscript,
}: {
  message: TeamRadioMessage;
  transcript?: string;
  onTranscript: (t: string) => void;
}) {
  const time = new Date(message.date).toLocaleTimeString("en-GB", { timeStyle: "medium" });

  return (
    <div style={{
      padding: "5px 8px",
      background: "var(--color-surface-2)",
      borderRadius: "var(--radius)",
      border: "1px solid var(--color-border)",
      fontSize: "11px",
    }}>
      <div style={{ display: "flex", gap: "8px", marginBottom: "2px" }}>
        <span style={{ fontWeight: 700 }}>#{message.driverNumber}</span>
        <span style={{ color: "var(--color-text-muted)" }}>{time}</span>
        <button
          onClick={() => {
            const audio = new Audio(message.recordingUrl);
            audio.play();
            transcribeAudio(message.recordingUrl, onTranscript);
          }}
          style={{
            marginLeft: "auto",
            padding: "1px 6px",
            fontSize: "10px",
            background: "transparent",
            border: "1px solid var(--color-border)",
            color: "var(--color-text-muted)",
            cursor: "pointer",
            borderRadius: "3px",
          }}
        >
          ▶
        </button>
      </div>
      {transcript && (
        <div style={{ color: "var(--color-text-muted)", fontStyle: "italic" }}>
          &ldquo;{transcript}&rdquo;
        </div>
      )}
    </div>
  );
}
