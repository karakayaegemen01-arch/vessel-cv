"use client";
// Fiş okuma: önce yapay zekâ (anahtar varsa), yoksa cihazda PDF metni / fotoğraf OCR + kurallar.
import { aiRead, fileText, type ReadStage } from "@/lib/ai/readFile";
import { parseReceiptText, type ParsedReceipt } from "./receiptParser";

export async function readReceipt(file: File, onStage?: (s: ReadStage, progress?: number) => void): Promise<ParsedReceipt | null> {
  onStage?.("ai");
  const ai = await aiRead<ParsedReceipt>("receipt", file);
  if (ai) return ai;
  const text = await fileText(file, onStage);
  if (!text.trim()) return null;
  const r = parseReceiptText(text);
  return r.amount || r.date ? r : null;
}
