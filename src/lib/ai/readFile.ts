"use client";
// Dosya okuma yardımcıları (belge, bilet, fiş için ortak):
// 1) aiRead: sunucudaki yapay zekâ okuyucusu (anahtar yoksa / hata / zaman aşımında null döner)
// 2) fileText: cihazda okuma — PDF içindeki metin; taranmış PDF veya fotoğrafta OCR (tesseract.js, Türkçe + İngilizce)
import { AI_TIMEOUT_MS, OCR_TIMEOUT_MS, type ReadKind } from "./limits";

export type ReadStage = "ai" | "pdf" | "ocr";

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => (clearTimeout(timer), resolve(v)),
      (e) => (clearTimeout(timer), reject(e)),
    );
  });
}

export async function aiRead<T>(kind: ReadKind, file: File): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS + 5_000);
  try {
    const body = new FormData();
    body.append("file", file);
    const res = await fetch(`/api/parse-document?kind=${kind}`, { method: "POST", body, signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const isPdf = (file: File) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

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
    const { data } = await withTimeout(worker.recognize(image), OCR_TIMEOUT_MS);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

/** Dosyadaki yazıları cihazda okur. Okunamazsa boş metin döner. */
export async function fileText(file: File, onStage?: (s: ReadStage, progress?: number) => void): Promise<string> {
  try {
    if (isPdf(file)) {
      onStage?.("pdf");
      const r = await pdfText(file);
      if (!r.firstPage) return r.text;
      onStage?.("ocr", 0);
      return r.text + "\n" + (await ocr(r.firstPage, (p) => onStage?.("ocr", p)));
    }
    if (file.type.startsWith("image/")) {
      onStage?.("ocr", 0);
      return await ocr(file, (p) => onStage?.("ocr", p));
    }
  } catch (e) {
    console.warn("Dosya okunamadı", e);
  }
  return "";
}
