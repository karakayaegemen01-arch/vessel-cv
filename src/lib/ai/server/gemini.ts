// Google Gemini sağlayıcısı (@google/genai, saf JS). Anahtar: GEMINI_API_KEY. Model: GEMINI_MODEL (varsayılan gemini-3.8-flash).
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AI_TIMEOUT_MS } from "../limits";
import type { AiProvider } from "./types";

export function geminiProvider(): AiProvider {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  return {
    name: "gemini",
    async read(schema, prompt, file) {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ inlineData: { mimeType: file.mimeType, data: file.data } }, { text: prompt }] }],
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(schema),
          temperature: 0,
          abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
        },
      });
      const text = response.text;
      if (!text) return null;
      // Şemaya uymayan yanıt hata fırlatır; rota bunu yakalayıp cihazda okumaya düşer
      return schema.parse(JSON.parse(text));
    },
  };
}
