// Anthropic Claude sağlayıcısı (yedek seçenek). Anahtar: ANTHROPIC_API_KEY.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { AI_TIMEOUT_MS } from "../limits";
import type { AiProvider } from "./types";

export function claudeProvider(): AiProvider {
  const client = new Anthropic();
  return {
    name: "claude",
    async read(schema, prompt, file) {
      const isPdf = file.mimeType === "application/pdf";
      const response = await client.beta.messages.parse(
        {
          model: "claude-opus-5-5",
          max_tokens: 4000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "low", format: betaZodOutputFormat(schema) },
          messages: [
            {
              role: "user",
              content: [
                isPdf
                  ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: file.data } }
                  : {
                      type: "image",
                      source: { type: "base64", media_type: file.mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp", data: file.data },
                    },
                { type: "text", text: prompt },
              ],
            },
          ],
        },
        { timeout: AI_TIMEOUT_MS },
      );
      if (response.stop_reason === "refusal") return null;
      return (response.parsed_output as z.infer<typeof schema>) ?? null;
    },
  };
}
