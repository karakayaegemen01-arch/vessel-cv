"use client";
// Kişisel belge okuma: önce yapay zekâ (anahtar varsa), yoksa cihazda metin/OCR + kurallar (pasaport MRZ, etiketli tarihler...).
import { aiRead, fileText, type ReadStage } from "@/lib/ai/readFile";
import { parseDocumentText } from "./parseText";
import type { ExtractedDocument } from "./types";

export type { ReadStage };

/** Dosyayı okur; hiçbir şey çıkarılamazsa null döner (kullanıcı elle doldurur). */
export async function readDocument(file: File, onStage?: (s: ReadStage, progress?: number) => void): Promise<ExtractedDocument | null> {
  onStage?.("ai");
  const ai = await aiRead<ExtractedDocument>("document", file);
  if (ai) return ai;
  const text = await fileText(file, onStage);
  return text.trim() ? parseDocumentText(text) : null;
}
