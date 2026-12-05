import { useState } from "react";
import { ArrowRight, FileAudio, Search, Trash2, Upload } from "lucide-react";
import { TranscriptSession } from "../types";

interface HistoryViewProps {
  sessions: TranscriptSession[];
  onOpenSession: (session: TranscriptSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onSelectFileClick: () => void;
}

export function HistoryView({
  sessions,
  onOpenSession,
  onDeleteSession,
  onSelectFileClick,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");

  const filtered = sessions.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.fileName.toLowerCase().includes(q) ||
      s.lines.some(
        (l) =>
          l.english.toLowerCase().includes(q) ||
          l.spanish.toLowerCase().includes(q)
      )
    );
  });

  return (
    <div className="max-w-5xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Historial de transcripciones
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Sesiones guardadas localmente en este navegador para consulta y práctica auditiva.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar historial..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      {sessions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <FileAudio className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900">
            Aún no hay transcripciones guardadas
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Inserta un archivo de audio para generar tu primera lectura bilingüe en inglés y español.
          </p>
          <button
            type="button"
            onClick={onSelectFileClick}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Insertar audio</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No se encontraron sesiones para “{query}”.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {filtered.map((session) => {
            const firstLine = session.lines[0];
            const dateLabel = new Date(session.createdAt).toLocaleDateString("es-ES", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            });
            return (
              <div
                key={session.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-slate-900 truncate">
                    {session.title}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1 tabular-nums">
                    <span>{session.fileName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.lines.length} líneas</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.detectedLanguage}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dateLabel}</span>
                  </div>
                  {firstLine && (
                    <p className="text-sm text-slate-700 mt-2 truncate">
                      <span className="font-bold">{firstLine.english}</span>
                      <span className="text-slate-400 mx-2">—</span>
                      <span className="font-light text-slate-600">{firstLine.spanish}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenSession(session)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Abrir</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(session.id)}
                    aria-label={`Eliminar ${session.title}`}
                    className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
