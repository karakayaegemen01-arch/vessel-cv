import type { z } from "zod";

export interface ReadInput {
  /** base64 */
  data: string;
  mimeType: string;
}

/** Yapay zekâ sağlayıcısı: dosyayı okuyup şemaya uygun nesne döndürür; okuyamazsa null */
export interface AiProvider {
  name: "gemini" | "claude";
  read<S extends z.ZodType>(schema: S, prompt: string, file: ReadInput): Promise<z.infer<S> | null>;
}
