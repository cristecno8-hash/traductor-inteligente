import "dotenv/config";
import express from "express";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_PORT = Number(process.env.PORT) || 3000;
const DEFAULT_HOST = process.env.HOST || "0.0.0.0";
const DEFAULT_IS_PROD = process.env.NODE_ENV === "production";

export interface CreateServerOptions {
  port?: number;
  host?: string;
  isProd?: boolean;
  distDir?: string;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// speechMetadata and speechConfig require v1beta with @google/genai >= 3.0.0
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);

function normalizeAudioMimeType(rawMime: string, filename: string): string {
  const lower = rawMime.toLowerCase().split(";")[0].trim();
  const ext = path.extname(filename).toLowerCase();

  if (lower === "audio/mpeg" || lower === "audio/mp3" || ext === ".mp3") {
    return "audio/mp3";
  }
  if (lower === "audio/wav" || lower === "audio/wave" || lower === "audio/x-wav" || ext === ".wav") {
    return "audio/wav";
  }
  if (lower === "audio/x-m4a" || lower === "audio/m4a" || lower === "audio/mp4" || ext === ".m4a") {
    return "audio/mp4";
  }
  if (lower === "audio/ogg" || lower === "application/ogg" || ext === ".ogg") {
    return "audio/ogg";
  }
  if (lower === "audio/flac" || lower === "audio/x-flac" || ext === ".flac") {
    return "audio/flac";
  }
  if (lower === "audio/aac" || ext === ".aac") {
    return "audio/aac";
  }
  if (lower === "audio/webm" || lower === "video/webm" || ext === ".webm") {
    return "audio/webm";
  }
  if (lower.startsWith("audio/")) {
    return lower;
  }
  return "audio/mp3";
}

function extractErrorDetails(err: unknown): { status: number; message: string } {
  const fallback = {
    status: 500,
    message: "Ocurrió un error al procesar la solicitud con el servicio de audio.",
  };

  if (!err || typeof err !== "object") {
    return fallback;
  }

  const record = err as Record<string, unknown>;
  const rawMessage = typeof record.message === "string" ? record.message : "";
  const statusCode =
    typeof record.status === "number"
      ? record.status
      : typeof record.code === "number"
        ? record.code
        : 500;

  if (
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    statusCode === 403
  ) {
    return {
      status: 403,
      message:
        "No se pudo autenticar la clave de API. Verifica la configuración de tu clave en Settings > Secrets.",
    };
  }

  if (rawMessage.includes("RESOURCE_EXHAUSTED") || statusCode === 429) {
    return {
      status: 429,
      message:
        "Se alcanzó el límite de solicitudes temporalmente. Espera unos segundos e inténtalo de nuevo.",
    };
  }

  if (rawMessage) {
    return {
      status: statusCode >= 400 && statusCode < 600 ? statusCode : 500,
      message: rawMessage,
    };
  }

  return fallback;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB max for reliable inlineData transcription
  },
});

interface BilingualLine {
  id: string;
  english: string;
  spanish: string;
}

interface StructuredTranslationResult {
  title: string;
  detectedLanguage: string;
  lines: Array<{
    english: string;
    spanish: string;
  }>;
}

export async function createServer(options: CreateServerOptions = {}) {
  const port = options.port ?? DEFAULT_PORT;
  const host = options.host ?? DEFAULT_HOST;
  const isProd = options.isProd ?? DEFAULT_IS_PROD;
  const distDir = options.distDir ?? (process.env.APP_DIST_DIR ? path.resolve(process.env.APP_DIST_DIR) : path.resolve(__dirname, "dist"));

  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/transcribe", (req, res, next) => {
    upload.single("audio")(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
          res.status(413).json({
            error: "El archivo supera el límite de 15 MB. Prueba con un clip más corto o comprimido.",
          });
          return;
        }
        res.status(400).json({ error: "No se pudo leer el archivo de audio enviado." });
        return;
      }
      next();
    });
  }, async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Falta configurar GEMINI_API_KEY en el servidor (Settings > Secrets).",
        });
        return;
      }

      const file = req.file;
      if (!file || !file.buffer || file.buffer.length === 0) {
        res.status(400).json({ error: "Debes adjuntar un archivo de audio válido." });
        return;
      }

      const mimeType = normalizeAudioMimeType(file.mimetype || "", file.originalname || "audio.mp3");
      const base64Audio = file.buffer.toString("base64");

      // Step 1: Verbatim audio transcription with gemini-3.5-transcribe (requires v1beta in @google/genai >= 3.0.0)
      // Falls back to multimodal gemini-4-hydrogen if gemini-3.5-transcribe returns 404 NOT_FOUND.
      const audioContents = {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Audio,
            },
          },
          {
            text: "Transcribe this audio accurately and verbatim with proper punctuation and natural sentence breaks. Preserve the spoken language. Return only the transcription text.",
          },
        ],
      };

      let transcribeResponse;
      try {
        transcribeResponse = await ttsAi.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: audioContents,
        });
      } catch (transcribeErr: unknown) {
        const msg =
          transcribeErr && typeof transcribeErr === "object" && "message" in transcribeErr
            ? String((transcribeErr as { message?: unknown }).message ?? "")
            : "";
        const status =
          transcribeErr && typeof transcribeErr === "object" && "status" in transcribeErr
            ? Number((transcribeErr as { status?: unknown }).status ?? 0)
            : 0;

        if (
          status === 404 ||
          msg.includes("NOT_FOUND") ||
          msg.includes("is not found") ||
          msg.includes("not supported")
        ) {
          transcribeResponse = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: audioContents,
          });
        } else {
          throw transcribeErr;
        }
      }

      const rawTranscript = (transcribeResponse.text ?? "").trim();
      if (!rawTranscript) {
        res.status(422).json({
          error: "No se pudo detectar voz o contenido transcribible en este audio.",
        });
        return;
      }

      // Step 2: Segment into clean bilingual line pairs (English + Spanish)
      const translationResponse = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Transforma la siguiente transcripción en una lista ordenada de líneas bilingües (inglés arriba, español debajo) para lectura y práctica auditiva.

Reglas estrictas:
1. Divide el texto en líneas naturales y manejables (una oración o cláusula clara por línea, idealmente entre 4 y 22 palabras para que cada línea en inglés pueda escucharse cómodamente).
2. Cada objeto en "lines" debe contener exactamente:
   - "english": la línea en inglés natural y bien puntuada. Si el audio original está en inglés, conserva fielmente lo que se dijo corrigiendo solo puntuación si falta. Si el audio original está en otro idioma (por ejemplo, español), tradúcela con precisión al inglés natural.
   - "spanish": la traducción clara, precisa y natural al español de esa misma línea en inglés.
3. "title": un título breve y descriptivo en español (3 a 6 palabras) sobre el tema del audio.
4. "detectedLanguage": el idioma principal detectado en la transcripción original (en español, ej. "Inglés", "Español", "Francés").

Transcripción original:
"""
${rawTranscript}
"""`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: "Título breve en español que resume el audio.",
              },
              detectedLanguage: {
                type: Type.STRING,
                description: "Idioma principal detectado en el audio original, escrito en español.",
              },
              lines: {
                type: Type.ARRAY,
                description: "Lista secuencial de líneas bilingües.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    english: {
                      type: Type.STRING,
                      description: "La línea en inglés.",
                    },
                    spanish: {
                      type: Type.STRING,
                      description: "La traducción natural al español debajo de la línea en inglés.",
                    },
                  },
                  required: ["english", "spanish"],
                },
              },
            },
            required: ["title", "detectedLanguage", "lines"],
          },
        },
      });

      const jsonText = (translationResponse.text ?? "{}").trim();
      const parsed = JSON.parse(jsonText) as Partial<StructuredTranslationResult>;

      const cleanedLines: BilingualLine[] = (Array.isArray(parsed.lines) ? parsed.lines : [])
        .filter(
          (item): item is { english: string; spanish: string } =>
            Boolean(item && typeof item.english === "string" && typeof item.spanish === "string") &&
            item.english.trim().length > 0 &&
            item.spanish.trim().length > 0
        )
        .map((item, idx) => ({
          id: `line-${Date.now()}-${idx}`,
          english: item.english.trim(),
          spanish: item.spanish.trim(),
        }));

      if (cleanedLines.length === 0) {
        res.status(422).json({
          error: "No se pudieron generar líneas bilingües a partir de este audio.",
        });
        return;
      }

      res.json({
        title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : "Transcripción de audio",
        detectedLanguage:
          typeof parsed.detectedLanguage === "string" && parsed.detectedLanguage.trim()
            ? parsed.detectedLanguage.trim()
            : "Inglés",
        rawTranscript,
        lines: cleanedLines,
      });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  app.post("/api/tts", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Falta configurar GEMINI_API_KEY en el servidor (Settings > Secrets).",
        });
        return;
      }

      const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      if (!rawText) {
        res.status(400).json({ error: "Se requiere texto en inglés para generar el audio." });
        return;
      }

      if (rawText.length > 1000) {
        res.status(400).json({ error: "La línea es demasiado larga para sintetizar audio." });
        return;
      }

      const requestedVoice = typeof req.body?.voice === "string" ? req.body.voice : "Kore";
      const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : "Kore";

      const ttsResponse = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: rawText,
                speechMetadata: {
                  style: "Clear, natural, articulate English pronunciation",
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: "El servicio de voz no devolvió datos de audio.",
        });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, "base64");
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Content-Length", wavBuffer.length.toString());
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.send(wavBuffer);
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  return await new Promise<{ app: express.Express; server: ReturnType<express.Express["listen"]>; port: number }>((resolve) => {
    const server = app.listen(port, host, () => {
      const addr = server.address();
      const boundPort = typeof addr === "object" && addr ? addr.port : port;
      console.log(`Server running on http://${host}:${boundPort}`);
      resolve({ app, server, port: boundPort });
    });
  });
}

if (!process.env.ELECTRON_MANAGED) {
  createServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
