import type { AttachedFile } from "@/domain/types";
import { putFile } from "@/lib/fileStore";

/** Demo sınırı: tek dosya en fazla 25 MB */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** Seçilen dosyayı tarayıcı dosya deposuna (IndexedDB) kaydeder */
export async function readAttachedFile(file: File | Blob, name?: string): Promise<AttachedFile> {
  const fileName = name ?? (file as File).name ?? "dosya";
  if (file.size > MAX_FILE_BYTES) return { name: fileName, size: file.size, mimeType: file.type };
  try {
    const fileId = await putFile(file);
    return { name: fileName, fileId, mimeType: file.type, size: file.size };
  } catch {
    return { name: fileName, size: file.size, mimeType: file.type };
  }
}
