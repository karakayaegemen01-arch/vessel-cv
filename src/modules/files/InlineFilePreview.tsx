"use client";

import { FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile } from "@/domain/types";
import { getFile } from "@/lib/fileStore";
import { cn } from "@/lib/utils";

/** Yüklenen dosyayı sayfa içinde gösterir (Belge Onay Merkezi'nde yan yana önizleme için) */
export function InlineFilePreview({ file, className }: { file?: AttachedFile; className?: string }) {
  const { t } = useI18n();
  const [url, setUrl] = useState<string | null>(file?.dataUrl ?? null);
  const [loading, setLoading] = useState(!!file?.fileId && !file?.dataUrl);

  useEffect(() => {
    setUrl(file?.dataUrl ?? null);
    if (!file?.fileId || file.dataUrl) {
      setLoading(false);
      return;
    }
    setLoading(true);
    let objectUrl: string | null = null;
    let active = true;
    getFile(file.fileId).then((blob) => {
      if (!active) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      }
      setLoading(false);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file?.fileId, file?.dataUrl]);

  const isImage = (file?.mimeType ?? file?.dataUrl ?? "").includes("image");
  return (
    <div className={cn("flex items-center justify-center overflow-auto rounded-lg bg-neutral-700 p-3", className)}>
      {loading ? (
        <p className="text-sm text-white/80">{t("common.loading")}</p>
      ) : url ? (
        isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={file?.name} className="max-h-full max-w-full rounded shadow-lg" />
        ) : (
          <iframe src={url} title={file?.name} className="h-full min-h-[480px] w-full rounded bg-white" />
        )
      ) : (
        <div className="flex flex-col items-center gap-2 rounded bg-card p-8 text-center text-sm text-muted-foreground">
          <FileText className="h-10 w-10" />
          <p className="font-medium text-foreground">{file?.name ?? t("approvals.noFile")}</p>
          <p>{file ? t("files.notStored") : t("approvals.noFileHint")}</p>
        </div>
      )}
    </div>
  );
}
