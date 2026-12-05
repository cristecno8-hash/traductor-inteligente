export interface BilingualLine {
  id: string;
  english: string;
  spanish: string;
}

export interface TranscriptSession {
  id: string;
  title: string;
  fileName: string;
  detectedLanguage: string;
  rawTranscript: string;
  lines: BilingualLine[];
  createdAt: string;
}

export type VoiceName = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export type AppView = "studio" | "history" | "guide";

export interface VoiceOption {
  id: VoiceName;
  label: string;
  tone: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: "Kore", label: "Kore", tone: "Clara y equilibrada" },
  { id: "Puck", label: "Puck", tone: "Ágil y expresiva" },
  { id: "Charon", label: "Charon", tone: "Grave y serena" },
  { id: "Fenrir", label: "Fenrir", tone: "Firme y directa" },
  { id: "Zephyr", label: "Zephyr", tone: "Suave y cálida" },
];
