import type { AttachedFile } from "@/domain/types";

/** Demo depolama sınırı: tarayıcı belleğini (localStorage) doldurmamak için */
export const MAX_INLINE_BYTES = 1_500_000;

/** Seçilen dosyayı küçükse dataURL olarak, büyükse yalnızca adıyla döndürür */
export function readAttachedFile(file: File): Promise<AttachedFile> {
  if (file.size > MAX_INLINE_BYTES) return Promise.resolve({ name: file.name });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, dataUrl: String(reader.result) });
    reader.onerror = () => resolve({ name: file.name });
    reader.readAsDataURL(file);
  });
}
