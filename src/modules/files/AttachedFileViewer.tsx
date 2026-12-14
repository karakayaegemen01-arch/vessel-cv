"use client";

import { Download, FileText, X } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile } from "@/domain/types";

/** Yüklenen dosyayı (PDF/görsel) üstte açar. ESC yalnızca bu pencereyi kapatır. */
export function AttachedFileViewer({ file, onClose }: { file: AttachedFile; onClose: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const isImage = file.dataUrl?.startsWith("data:image");
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border bg-card shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
          <p className="truncate text-sm font-semibold">{file.name}</p>
          <div className="flex items-center gap-1">
            {file.dataUrl && (
              <a href={file.dataUrl} download={file.name} className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-muted" aria-label={t("docs.download")}>
                <Download className="h-4 w-4" />
              </a>
            )}
            <Button variant="ghost" size="icon" onClick={onClose} aria-label={t("fleet.detail.close")}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="overflow-auto bg-neutral-700 p-4">
          {file.dataUrl ? (
            isImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file.dataUrl} alt={file.name} className="mx-auto max-w-full rounded shadow-lg" />
            ) : (
              <iframe src={file.dataUrl} title={file.name} className="h-[75vh] w-full rounded bg-white" />
            )
          ) : (
            <div className="flex flex-col items-center gap-2 rounded bg-card p-10 text-center text-sm text-muted-foreground">
              <FileText className="h-10 w-10" />
              <p className="font-medium text-foreground">{file.name}</p>
              <p>{t("files.notStored")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
