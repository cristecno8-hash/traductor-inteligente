import { useCallback, useEffect, useRef, useState } from "react";
import { AudioSidebar } from "./components/AudioSidebar";
import { BilingualReader } from "./components/BilingualReader";
import { GuideView } from "./components/GuideView";
import { HistoryView } from "./components/HistoryView";
import {
  AppView,
  BilingualLine,
  TranscriptSession,
  VoiceName,
} from "./types";

const STORAGE_KEY = "vozlinea_sessions_v1";

function loadSavedSessions(): TranscriptSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>("studio");
  const [sessions, setSessions] = useState<TranscriptSession[]>(() =>
    loadSavedSessions()
  );
  const [currentSession, setCurrentSession] = useState<TranscriptSession | null>(
    () => {
      const saved = loadSavedSessions();
      return saved[0] ?? null;
    }
  );

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStage, setProcessingStage] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedVoice, setSelectedVoice] = useState<VoiceName>("Kore");
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const [activeLineId, setActiveLineId] = useState<string | null>(null);
  const [loadingLineId, setLoadingLineId] = useState<string | null>(null);
  const [isPlayingAll, setIsPlayingAll] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const lineAudioRef = useRef<HTMLAudioElement | null>(null);
  const playAllAbortRef = useRef<boolean>(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 20)));
    } catch {
      // Ignore storage quota errors
    }
  }, [sessions]);

  useEffect(() => {
    return () => {
      if (lineAudioRef.current) {
        lineAudioRef.current.pause();
      }
      for (const url of ttsCacheRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopLineAudio = useCallback(() => {
    playAllAbortRef.current = true;
    setIsPlayingAll(false);
    setActiveLineId(null);
    setLoadingLineId(null);
    if (lineAudioRef.current) {
      lineAudioRef.current.pause();
      lineAudioRef.current.currentTime = 0;
      lineAudioRef.current.onended = null;
      lineAudioRef.current.onerror = null;
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopLineAudio();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stopLineAudio]);

  useEffect(() => {
    if (lineAudioRef.current) {
      lineAudioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const processAudioFile = useCallback(
    async (file: File) => {
      if (file.size > 15 * 1024 * 1024) {
        setErrorMessage(
          "El archivo supera el tamaño máximo de 15 MB. Selecciona un audio más corto o comprimido."
        );
        return;
      }

      stopLineAudio();
      setActiveView("studio");
      setErrorMessage(null);
      setIsProcessing(true);
      setProcessingStage("Transcribiendo audio y traduciendo línea por línea...");

      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      const nextObjectUrl = URL.createObjectURL(file);
      setAudioUrl(nextObjectUrl);

      try {
        const formData = new FormData();
        formData.append("audio", file);

        const response = await fetch("/api/transcribe", {
          method: "POST",
          body: formData,
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(
            data?.error || "No se pudo transcribir este archivo de audio."
          );
        }

        const newSession: TranscriptSession = {
          id: `session-${Date.now()}`,
          title: data.title || file.name.replace(/\.[^.]+$/, ""),
          fileName: file.name,
          detectedLanguage: data.detectedLanguage || "Inglés",
          rawTranscript: data.rawTranscript || "",
          lines: Array.isArray(data.lines) ? data.lines : [],
          createdAt: new Date().toISOString(),
        };

        setCurrentSession(newSession);
        setSessions((prev) => [newSession, ...prev]);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Ocurrió un error inesperado al procesar el audio.";
        setErrorMessage(message);
      } finally {
        setIsProcessing(false);
        setProcessingStage("");
      }
    },
    [audioUrl, stopLineAudio]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      void processAudioFile(file);
    }
  };

  const handleSelectFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleStartRecording = async () => {
    setErrorMessage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (recordingTimerRef.current !== null) {
          window.clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        setIsRecording(false);
        setRecordingSeconds(0);

        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size > 0) {
          const timestamp = new Date().toLocaleTimeString("es-ES", {
            hour: "2-digit",
            minute: "2-digit",
          });
          const recordedFile = new File(
            [blob],
            `grabacion-${timestamp.replace(":", "-")}.webm`,
            { type: blob.type || "audio/webm" }
          );
          void processAudioFile(recordedFile);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setErrorMessage(
        "No se pudo acceder al micrófono. Verifica los permisos del navegador o sube un archivo de audio."
      );
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const fetchOrGetLineAudioUrl = useCallback(
    async (text: string, voice: VoiceName): Promise<string> => {
      const cacheKey = `${voice}::${text}`;
      const cached = ttsCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, voice }),
      });

      if (!response.ok) {
        let message = "No se pudo generar el audio de esta línea.";
        try {
          const errJson = await response.json();
          if (errJson?.error) message = errJson.error;
        } catch {
          // ignore non-json error body
        }
        throw new Error(message);
      }

      const wavBlob = await response.blob();
      const url = URL.createObjectURL(wavBlob);
      ttsCacheRef.current.set(cacheKey, url);
      return url;
    },
    []
  );

  const playSingleLineAudio = useCallback(
    async (line: BilingualLine): Promise<boolean> => {
      setErrorMessage(null);
      setLoadingLineId(line.id);

      try {
        const url = await fetchOrGetLineAudioUrl(line.english, selectedVoice);
        setLoadingLineId(null);

        if (!lineAudioRef.current) {
          lineAudioRef.current = new Audio();
        }
        const player = lineAudioRef.current;
        player.pause();
        player.src = url;
        player.playbackRate = playbackRate;

        setActiveLineId(line.id);
        const rowEl = document.getElementById(`bilingual-line-${line.id}`);
        rowEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });

        return await new Promise<boolean>((resolve) => {
          player.onended = () => {
            setActiveLineId((current) => (current === line.id ? null : current));
            resolve(true);
          };
          player.onerror = () => {
            setActiveLineId((current) => (current === line.id ? null : current));
            resolve(false);
          };
          player.play().catch(() => {
            setActiveLineId(null);
            resolve(false);
          });
        });
      } catch (err) {
        setLoadingLineId(null);
        setActiveLineId(null);
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Error al reproducir el audio de la línea."
        );
        return false;
      }
    },
    [fetchOrGetLineAudioUrl, playbackRate, selectedVoice]
  );

  const handleToggleLineAudio = (line: BilingualLine) => {
    if (activeLineId === line.id) {
      stopLineAudio();
      return;
    }
    playAllAbortRef.current = true;
    setIsPlayingAll(false);
    void playSingleLineAudio(line);
  };

  const handleTogglePlayAll = async () => {
    if (!currentSession || currentSession.lines.length === 0) return;

    if (isPlayingAll) {
      stopLineAudio();
      return;
    }

    stopLineAudio();
    playAllAbortRef.current = false;
    setIsPlayingAll(true);

    for (const line of currentSession.lines) {
      if (playAllAbortRef.current) break;
      const finished = await playSingleLineAudio(line);
      if (!finished || playAllAbortRef.current) break;
    }

    if (!playAllAbortRef.current) {
      setIsPlayingAll(false);
      setActiveLineId(null);
    }
  };

  const handleSelectSession = (session: TranscriptSession) => {
    stopLineAudio();
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setCurrentSession(session);
    setActiveView("studio");
  };

  const handleDeleteSession = (sessionId: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      if (currentSession?.id === sessionId) {
        stopLineAudio();
        if (audioUrl) {
          URL.revokeObjectURL(audioUrl);
          setAudioUrl(null);
        }
        setCurrentSession(next[0] ?? null);
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.webm,.aac"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#estudio"
            onClick={(e) => {
              e.preventDefault();
              setActiveView("studio");
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            VozLínea
          </a>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveView("studio")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeView === "studio"
                  ? "text-slate-900 border-slate-900"
                  : "border-transparent hover:text-slate-900"
              }`}
            >
              Estudio
            </button>
            <button
              type="button"
              onClick={() => setActiveView("history")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeView === "history"
                  ? "text-slate-900 border-slate-900"
                  : "border-transparent hover:text-slate-900"
              }`}
            >
              Historial
            </button>
            <button
              type="button"
              onClick={() => setActiveView("guide")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeView === "guide"
                  ? "text-slate-900 border-slate-900"
                  : "border-transparent hover:text-slate-900"
              }`}
            >
              Guía
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleSelectFileClick}
              disabled={isProcessing || isRecording}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Insertar audio
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-10 py-8">
        {activeView === "studio" && (
          <div className="flex flex-col lg:flex-row items-start gap-8">
            <AudioSidebar
              currentSession={currentSession}
              sessions={sessions}
              audioUrl={audioUrl}
              isProcessing={isProcessing}
              isRecording={isRecording}
              recordingSeconds={recordingSeconds}
              selectedVoice={selectedVoice}
              playbackRate={playbackRate}
              onSelectFileClick={handleSelectFileClick}
              onStartRecording={handleStartRecording}
              onStopRecording={handleStopRecording}
              onChangeVoice={(voice) => {
                stopLineAudio();
                setSelectedVoice(voice);
              }}
              onChangePlaybackRate={setPlaybackRate}
              onSelectSession={handleSelectSession}
              onDeleteSession={handleDeleteSession}
            />

            <BilingualReader
              session={currentSession}
              isProcessing={isProcessing}
              processingStage={processingStage}
              errorMessage={errorMessage}
              activeLineId={activeLineId}
              loadingLineId={loadingLineId}
              isPlayingAll={isPlayingAll}
              isRecording={isRecording}
              onDismissError={() => setErrorMessage(null)}
              onDropFile={(file) => void processAudioFile(file)}
              onSelectFileClick={handleSelectFileClick}
              onStartRecording={handleStartRecording}
              onStopRecording={handleStopRecording}
              onToggleLineAudio={handleToggleLineAudio}
              onTogglePlayAll={() => void handleTogglePlayAll()}
            />
          </div>
        )}

        {activeView === "history" && (
          <HistoryView
            sessions={sessions}
            onOpenSession={handleSelectSession}
            onDeleteSession={handleDeleteSession}
            onSelectFileClick={handleSelectFileClick}
          />
        )}

        {activeView === "guide" && (
          <GuideView onBackToStudio={() => setActiveView("studio")} />
        )}
      </div>
    </div>
  );
}
