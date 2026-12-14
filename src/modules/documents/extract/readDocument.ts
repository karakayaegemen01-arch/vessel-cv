"use client";
// Belge okuma sırası:
// 1) Sunucuda yapay zekâ (ANTHROPIC_API_KEY varsa) → en iyi sonuç, el yazısı ve fotoğraflarda da çalışır.
// 2) Yoksa cihazda: PDF ise içindeki metin; taranmış PDF veya fotoğraf ise OCR (tesseract.js, Türkçe + İngilizce).
// 3) Okunan metin kurallarla ayrıştırılır (pasaport MRZ, etiketli tarihler, belge no, kurum).
import type { ExtractedDocument } from "./types";
import { parseDocumentText } from "./parseText";

export type ReadStage = "ai" | "pdf" | "ocr";

async function tryAi(file: File): Promise<ExtractedDocument | null> {
  try {
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/parse-document", { method: "POST", body });
    if (!res.ok) return null;
    return (await res.json()) as ExtractedDocument;
  } catch {
    return null;
  }
}

async function pdfText(file: File): Promise<{ text: string; firstPage?: Blob }> {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  const { text } = await extractText(pdf, { mergePages: true });
  const merged = Array.isArray(text) ? text.join("\n") : text;
  if (merged.replace(/\s/g, "").length > 40) return { text: merged };
  // Taranmış PDF: ilk sayfayı resme çevirip OCR'a gönder
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await page.render({ canvasContext: canvas.getContext("2d")!, viewport, canvas } as any).promise;
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  return { text: merged, firstPage: blob ?? undefined };
}

async function ocr(image: Blob, onProgress?: (p: number) => void): Promise<string> {
  const Tesseract = await import("tesseract.js");
  const worker = await Tesseract.createWorker(["tur", "eng"], 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

/** Dosyayı okur; hiçbir şey çıkarılamazsa null döner (kullanıcı elle doldurur). */
export async function readDocument(file: File, onStage?: (s: ReadStage, progress?: number) => void): Promise<ExtractedDocument | null> {
  onStage?.("ai");
  const ai = await tryAi(file);
  if (ai) return ai;
  try {
    let text = "";
    if (file.type === "application/pdf") {
      onStage?.("pdf");
      const r = await pdfText(file);
      text = r.text;
      if (r.firstPage) {
        onStage?.("ocr", 0);
        text += "\n" + (await ocr(r.firstPage, (p) => onStage?.("ocr", p)));
      }
    } else if (file.type.startsWith("image/")) {
      onStage?.("ocr", 0);
      text = await ocr(file, (p) => onStage?.("ocr", p));
    }
    if (!text.trim()) return null;
    return parseDocumentText(text);
  } catch (e) {
    console.warn("Belge okunamadı", e);
    return null;
  }
}
