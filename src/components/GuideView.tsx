import { Download, Mic, Upload, Volume2 } from "lucide-react";

interface GuideViewProps {
  onBackToStudio: () => void;
}

export function GuideView({ onBackToStudio }: GuideViewProps) {
  return (
    <div className="max-w-4xl mx-auto w-full">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Cómo funciona VozLínea
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Flujo de trabajo diseñado para estudiar, revisar y escuchar audio bilingüe en escritorio.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToStudio}
          className="px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer self-start sm:self-auto"
        >
          Volver al estudio
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5 text-slate-700" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              01. Inserta o graba cualquier audio
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Arrastra un archivo de audio (MP3, WAV, M4A, OGG, FLAC o WEBM, hasta 15 MB) o utiliza el micrófono de tu equipo para grabar directamente. El audio puede estar en inglés, español u otro idioma.
            </p>
          </div>
        </div>

        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <Mic className="w-5 h-5 text-slate-700" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              02. Lectura bilingüe contrastada
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Cada fragmento se organiza automáticamente en pares de lectura: la línea superior en{" "}
              <strong className="font-bold text-slate-900">inglés en negrita</strong> y la línea inferior con su{" "}
              <span className="font-light text-slate-700">traducción al español en estilo light</span>.
            </p>
          </div>
        </div>

        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <Volume2 className="w-5 h-5 text-slate-700" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              03. Escucha cada línea en inglés al instante
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Al final de cada línea en inglés encontrarás un botón de audio para escuchar su pronunciación individual, o bien usar{" "}
              <span className="font-medium text-slate-800">Escuchar todo en inglés</span> para reproducir todas las líneas en secuencia. Desde la barra lateral puedes cambiar la voz y ajustar la velocidad entre 0.85x, 1.0x y 1.15x.
            </p>
          </div>
        </div>

        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <Download className="w-5 h-5 text-slate-700" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              04. Exportación y atajos de teclado
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Copia todo el texto bilingüe con un clic o descárgalo como archivo <span className="font-mono text-xs">.txt</span>. Pulsa la tecla{" "}
              <kbd className="px-1.5 py-0.5 text-xs font-mono bg-slate-100 border border-slate-200 rounded">
                Esc
              </kbd>{" "}
              en cualquier momento para detener la reproducción de audio en curso.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
