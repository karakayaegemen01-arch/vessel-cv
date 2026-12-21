// Google Gemini sağlayıcısı (@google/genai, saf JS). Anahtar: GEMINI_API_KEY.
// Model: GEMINI_MODEL (varsayılan gemini-3.8-flash). Model yoğunluk (503/429) ya da zaman aşımı verirse sıradaki modele geçilir.
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AI_TIMEOUT_MS } from "../limits";
import type { AiProvider } from "./types";

const FALLBACK_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
/** Tek denemenin en uzun süresi; toplam süre AI_TIMEOUT_MS'yi geçmez */
const ATTEMPT_MS = 20_000;

function retryable(e: unknown) {
  const msg = String((e as Error)?.message ?? e);
  const status = (e as { status?: number })?.status;
  return status === 429 || status === 500 || status === 503 || status === 404 || /abort|timeout|UNAVAILABLE|RESOURCE_EXHAUSTED|NOT_FOUND/i.test(msg);
}

export function geminiProvider(): AiProvider {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const preferred = process.env.GEMINI_MODEL?.trim();
  const models = preferred ? [preferred, ...FALLBACK_MODELS.filter((m) => m !== preferred)] : FALLBACK_MODELS;
  return {
    name: "gemini",
    async read(schema, prompt, file) {
      const deadline = Date.now() + AI_TIMEOUT_MS;
      let lastError: unknown;
      for (const model of models) {
        const left = deadline - Date.now();
        if (left < 3_000) break;
        try {
          const response = await ai.models.generateContent({
            model,
            contents: [{ role: "user", parts: [{ inlineData: { mimeType: file.mimeType, data: file.data } }, { text: prompt }] }],
            config: {
              responseMimeType: "application/json",
              responseJsonSchema: z.toJSONSchema(schema),
              temperature: 0,
              abortSignal: AbortSignal.timeout(Math.min(ATTEMPT_MS, left)),
            },
          });
          const text = response.text;
          if (!text) return null;
          // Şemaya uymayan yanıt hata fırlatır; rota bunu yakalayıp cihazda okumaya düşer
          return schema.parse(JSON.parse(text));
        } catch (e) {
          lastError = e;
          if (!retryable(e)) throw e;
          console.warn(`Gemini ${model} kullanılamadı, sıradaki model deneniyor:`, String((e as Error)?.message ?? e).slice(0, 160));
        }
      }
      throw lastError ?? new Error("Gemini zaman aşımı");
    },
  };
}
