// Yüklenen dosyalar için ortak sınırlar (hem tarayıcıda hem sunucuda kullanılır)
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const READABLE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"] as const;
/** Yapay zekâ okuması için en uzun bekleme; aşılırsa cihazda okumaya geçilir */
export const AI_TIMEOUT_MS = 45_000;
/** Cihazda fotoğraf okuması (OCR) için en uzun bekleme */
export const OCR_TIMEOUT_MS = 90_000;

export type ReadKind = "document" | "ticket" | "receipt";

export function fileProblem(file: { size: number; type: string; name: string }): "too_large" | "unsupported" | null {
  if (file.size > MAX_UPLOAD_BYTES) return "too_large";
  const type = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
  if (!(READABLE_TYPES as readonly string[]).includes(type)) return "unsupported";
  return null;
}
