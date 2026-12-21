"use client";

import { CloudOff, CloudUpload } from "lucide-react";
import { useI18n } from "@/core/i18n/I18nProvider";
import { formatDateTime } from "@/lib/utils";
import { usePwa } from "./PwaProvider";

/** Bağlantı yokken üstte görünen şerit; bağlantı gelince bekleyenler gönderildi bilgisi */
export function OfflineBanner() {
  const { t, locale } = useI18n();
  const { online, lastSync, pending, justSent } = usePwa();
  if (online && !justSent) return null;
  if (online)
    return (
      <div className="flex items-center justify-center gap-2 bg-emerald-700 px-3 py-1.5 text-center text-xs font-medium text-white" role="status">
        <CloudUpload className="h-3.5 w-3.5" />
        {t("pwa.sent", { n: justSent })}
      </div>
    );
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 bg-ink px-3 py-1.5 text-center text-xs text-white" role="status">
      <CloudOff className="h-3.5 w-3.5 text-primary" />
      <span className="font-semibold">{t("pwa.offline")}</span>
      {lastSync && <span className="text-ink-muted">{t("pwa.lastSync", { d: formatDateTime(lastSync, locale) })}</span>}
      <span className="text-ink-muted">{pending ? t("pwa.pending", { n: pending }) : t("pwa.offlineHint")}</span>
    </div>
  );
}
