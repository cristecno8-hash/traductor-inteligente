import { useEffect, useRef, useState } from "react";
import {
  FileAudio,
  Mic,
  Pause,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import {
  TranscriptSession,
  VOICE_OPTIONS,
  VoiceName,
} from "../types";

interface AudioSidebarProps {
  currentSession: TranscriptSession | null;
  sessions: TranscriptSession[];
  audioUrl: string | null;
  isProcessing: boolean;
  isRecording: boolean;
  recordingSeconds: number;
  selectedVoice: VoiceName;
  playbackRate: number;
  onSelectFileClick: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onChangeVoice: (voice: VoiceName) => void;
  onChangePlaybackRate: (rate: number) => void;
  onSelectSession: (session: TranscriptSession) => void;
  onDeleteSession: (sessionId: string) => void;
}

function formatSeconds(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec < 0) return "00:00";
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function AudioSidebar({
  currentSession,
  sessions,
  audioUrl,
  isProcessing,
  isRecording,
  recordingSeconds,
  selectedVoice,
  playbackRate,
  onSelectFileClick,
  onStartRecording,
  onStopRecording,
  onChangeVoice,
  onChangePlaybackRate,
  onSelectSession,
  onDeleteSession,
}: AudioSidebarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isOriginalPlaying, setIsOriginalPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setIsOriginalPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const toggleOriginalPlay = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (el.paused) {
      void el.play();
      setIsOriginalPlaying(true);
    } else {
      el.pause();
      setIsOriginalPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    if (!el) return;
    const nextTime = Number(e.target.value);
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  return (
    <aside className="w-full lg:w-[300px] shrink-0 flex flex-col gap-6">
      {/* Entrada de audio */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Fuente de audio
        </h2>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onSelectFileClick}
            disabled={isProcessing || isRecording}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>Subir archivo de audio</span>
          </button>

          {!isRecording ? (
            <button
              type="button"
              onClick={onStartRecording}
              disabled={isProcessing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-4 h-4 shrink-0 text-slate-600" />
              <span>Grabar con micrófono</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStopRecording}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="tabular-nums">
                Detener grabación ({formatSeconds(recordingSeconds)})
              </span>
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500 mt-3 leading-relaxed">
          Formatos compatibles: MP3, WAV, M4A, OGG, FLAC y WEBM hasta 15 MB.
        </p>
      </section>

      {/* Reproductor del audio original */}
      {audioUrl && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900 truncate">
              Audio original
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
              {formatSeconds(currentTime)} / {formatSeconds(duration)}
            </span>
          </div>

          {currentSession && (
            <div className="flex items-center gap-2 text-xs text-slate-600 mb-3 min-w-0">
              <FileAudio className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{currentSession.fileName}</span>
            </div>
          )}

          <audio
            ref={audioRef}
            src={audioUrl}
            onTimeUpdate={() => {
              if (audioRef.current) {
                setCurrentTime(audioRef.current.currentTime);
              }
            }}
            onLoadedMetadata={() => {
              if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
                setDuration(audioRef.current.duration);
              }
            }}
            onEnded={() => setIsOriginalPlaying(false)}
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleOriginalPlay}
              aria-label={isOriginalPlaying ? "Pausar audio original" : "Reproducir audio original"}
              className="w-10 h-10 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              {isOriginalPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              aria-label="Progreso del audio original"
              className="w-full accent-blue-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
            />
          </div>
        </section>
      )}

      {/* Voz y velocidad para líneas en inglés */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Volume2 className="w-4 h-4 text-slate-600 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900">
            Audio por línea en inglés
          </h2>
        </div>

        <label
          htmlFor="voice-select"
          className="block text-xs font-medium text-slate-600 mb-1.5"
        >
          Voz de pronunciación
        </label>
        <select
          id="voice-select"
          value={selectedVoice}
          onChange={(e) => onChangeVoice(e.target.value as VoiceName)}
          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 mb-4"
        >
          {VOICE_OPTIONS.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label} — {v.tone}
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium text-slate-600">Velocidad</span>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {playbackRate.toFixed(2).replace(/\.00$/, ".0")}x
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          {[0.85, 1, 1.15].map((rate) => {
            const active = playbackRate === rate;
            return (
              <button
                key={rate}
                type="button"
                onClick={() => onChangePlaybackRate(rate)}
                className={`py-1.5 text-xs font-medium rounded-md tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {rate === 1 ? "1.0x" : `${rate}x`}
              </button>
            );
          })}
        </div>
      </section>

      {/* Historial rápido */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Transcripciones recientes
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {sessions.length}
          </span>
        </div>

        {sessions.length === 0 ? (
          <p className="text-xs text-slate-500 leading-relaxed">
            Aquí aparecerán tus audios transcritos para volver a leerlos o escucharlos en cualquier momento.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 -mx-2">
            {sessions.slice(0, 6).map((session) => {
              const isSelected = currentSession?.id === session.id;
              return (
                <li
                  key={session.id}
                  className={`group flex items-center justify-between gap-2 px-2 py-2.5 rounded-lg transition-colors ${
                    isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSession(session)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <p
                      className={`text-sm truncate ${
                        isSelected
                          ? "font-semibold text-blue-900"
                          : "font-medium text-slate-800"
                      }`}
                    >
                      {session.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate tabular-nums mt-0.5">
                      {session.lines.length} líneas · {session.detectedLanguage}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(session.id)}
                    aria-label={`Eliminar ${session.title}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </aside>
  );
}
