import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileAudio,
  Loader2,
  Mic,
  Pause,
  Play,
  Search,
  Square,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { BilingualLine, TranscriptSession } from "../types";

interface BilingualReaderProps {
  session: TranscriptSession | null;
  isProcessing: boolean;
  processingStage: string;
  errorMessage: string | null;
  activeLineId: string | null;
  loadingLineId: string | null;
  isPlayingAll: boolean;
  isRecording: boolean;
  onDismissError: () => void;
  onDropFile: (file: File) => void;
  onSelectFileClick: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onToggleLineAudio: (line: BilingualLine) => void;
  onTogglePlayAll: () => void;
}

export function BilingualReader({
  session,
  isProcessing,
  processingStage,
  errorMessage,
  activeLineId,
  loadingLineId,
  isPlayingAll,
  isRecording,
  onDismissError,
  onDropFile,
  onSelectFileClick,
  onStartRecording,
  onStopRecording,
  onToggleLineAudio,
  onTogglePlayAll,
}: BilingualReaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const filteredLines = useMemo(() => {
    if (!session) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return session.lines;
    return session.lines.filter(
      (line) =>
        line.english.toLowerCase().includes(q) ||
        line.spanish.toLowerCase().includes(q)
    );
  }, [session, searchQuery]);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isProcessing) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isProcessing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onDropFile(file);
    }
  };

  const handleCopyAll = async () => {
    if (!session) return;
    const text = session.lines
      .map((l) => `${l.english}\n${l.spanish}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadTxt = () => {
    if (!session) return;
    const header = `${session.title}\nArchivo: ${session.fileName}\n\n`;
    const body = session.lines
      .map((l) => `${l.english}\n${l.spanish}`)
      .join("\n\n");
    const blob = new Blob([header + body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${session.title.toLowerCase().replace(/[^a-z0-9]+/gi, "-") || "transcripcion"}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="flex-1 min-w-0 flex flex-col gap-5">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 px-4 py-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900"
        >
          <div className="flex items-start gap-2.5 text-sm">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Cerrar aviso"
            className="p-1 text-red-600 hover:text-red-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Estado de carga */}
      {isProcessing && (
        <section className="bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Procesando audio
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">{processingStage}</p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="py-5 space-y-2.5 animate-pulse">
                <div className="flex items-center justify-between gap-6">
                  <div className="h-5 bg-slate-200 rounded w-3/4" />
                  <div className="h-9 bg-slate-100 rounded-lg w-24 shrink-0" />
                </div>
                <div className="h-4 bg-slate-100 rounded w-2/3" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Estado vacío (Dropzone de escritorio) */}
      {!isProcessing && !session && (
        <section
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`bg-white border-2 border-dashed rounded-xl px-8 py-16 text-center transition-colors ${
            isDragging
              ? "border-blue-500 bg-blue-50/40"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="max-w-lg mx-auto flex flex-col items-center">
            <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center mb-5">
              <FileAudio className="w-6 h-6 text-slate-700" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
              Inserta un audio para transcribir y traducir línea por línea
            </h1>
            <p className="text-[15px] text-slate-600 mt-3 leading-relaxed">
              Obtendrás cada frase en{" "}
              <strong className="font-bold text-slate-900">inglés en negrita</strong>{" "}
              con un botón para escucharla al instante, y debajo su traducción al{" "}
              <span className="font-light text-slate-700">español en estilo light</span>.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
              <button
                type="button"
                onClick={onSelectFileClick}
                disabled={isRecording}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Seleccionar archivo de audio</span>
              </button>

              {!isRecording ? (
                <button
                  type="button"
                  onClick={onStartRecording}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Mic className="w-4 h-4 shrink-0 text-slate-600" />
                  <span>Grabar audio</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStopRecording}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>Detener y transcribir</span>
                </button>
              )}
            </div>

            <p className="text-xs text-slate-500 mt-5">
              También puedes arrastrar y soltar tu archivo aquí · MP3 · WAV · M4A · OGG · WEBM
            </p>
          </div>
        </section>
      )}

      {/* Hoja de lectura bilingüe */}
      {!isProcessing && session && (
        <section
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`bg-white border rounded-xl overflow-hidden transition-colors ${
            isDragging ? "border-blue-500 ring-2 ring-blue-500/20" : "border-slate-200"
          }`}
        >
          {/* Cabecera del documento */}
          <div className="px-6 py-5 border-b border-slate-200 flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900 text-balance">
                  {session.title}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1.5 tabular-nums">
                  <span>{session.lines.length} líneas</span>
                  <span aria-hidden="true">·</span>
                  <span>Audio en {session.detectedLanguage}</span>
                  <span aria-hidden="true">·</span>
                  <span>Inglés (negrita) / Español (light)</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onTogglePlayAll}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isPlayingAll
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-slate-900 text-white hover:bg-slate-800"
                  }`}
                >
                  {isPlayingAll ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span>Detener lectura</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span>Escuchar todo en inglés</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Descargar .txt</span>
                </button>
              </div>
            </div>

            {/* Filtro rápido */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar en inglés o español..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {/* Lista de líneas bilingües */}
          {filteredLines.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No hay líneas que coincidan con “{searchQuery}”.
            </div>
          ) : (
            <ol className="divide-y divide-slate-100">
              {filteredLines.map((line, index) => {
                const isActive = activeLineId === line.id;
                const isLoading = loadingLineId === line.id;
                const lineNumber = String(index + 1).padStart(2, "0");

                return (
                  <li
                    key={line.id}
                    id={`bilingual-line-${line.id}`}
                    className={`px-6 py-5 transition-colors ${
                      isActive ? "bg-blue-50/50" : "hover:bg-slate-50/60"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <span className="text-xs font-mono tabular-nums text-slate-400 pt-1.5 select-none shrink-0 w-6">
                        {lineNumber}
                      </span>

                      <div className="flex-1 min-w-0">
                        {/* Línea en inglés (Bold) + botón de audio al final de la línea */}
                        <div className="flex items-start justify-between gap-4">
                          <p className="font-bold text-[17px] leading-snug text-slate-900">
                            {line.english}
                          </p>

                          <button
                            type="button"
                            onClick={() => onToggleLineAudio(line)}
                            disabled={isLoading}
                            title={
                              isActive
                                ? "Detener audio de esta línea"
                                : "Escuchar audio de esta línea en inglés"
                            }
                            aria-label={
                              isActive
                                ? `Detener audio: ${line.english}`
                                : `Escuchar en inglés: ${line.english}`
                            }
                            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isActive
                                ? "bg-blue-600 text-white border-blue-600 hover:bg-blue-700"
                                : isLoading
                                  ? "bg-slate-100 text-slate-600 border-slate-200 cursor-wait"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                            }`}
                          >
                            {isLoading ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                <span>Cargando</span>
                              </>
                            ) : isActive ? (
                              <>
                                <Pause className="w-3.5 h-3.5 fill-current shrink-0" />
                                <span>Detener</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Escuchar</span>
                              </>
                            )}
                          </button>
                        </div>

                        {/* Traducción al español debajo (Light) */}
                        <p className="font-light text-[15.5px] leading-relaxed text-slate-600 mt-1.5 pr-12">
                          {line.spanish}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}
    </main>
  );
}
