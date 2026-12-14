"use client";

import { Anchor, Download, X } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewDocument, CrewMember } from "@/domain/types";
import { formatDate } from "@/lib/utils";

/**
 * Belgenin taranmış halini gösterir. Gerçek dosya (scanUrl) varsa onu açar;
 * yoksa demo amaçlı "taranmış belge" görünümü üretir.
 */
export function DocumentScanViewer({ doc, crew, onClose }: { doc: CrewDocument; crew?: CrewMember; onClose: () => void }) {
  const { t, locale } = useI18n();

  useEffect(() => {
    // Üstteki pencereyi kapatmadan yalnızca bu görüntüleyiciyi kapat
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const isPdf = doc.scanUrl?.toLowerCase().endsWith(".pdf");

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border bg-card shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{doc.title}</p>
            <p className="font-mono text-xs text-muted-foreground">{doc.documentNo}</p>
          </div>
          <div className="flex items-center gap-1">
            {doc.scanUrl && (
              <a
                href={doc.scanUrl}
                download
                className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-muted"
                aria-label={t("docs.download")}
              >
                <Download className="h-4 w-4" />
              </a>
            )}
            <Button variant="ghost" size="icon" onClick={onClose} aria-label={t("fleet.detail.close")}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="overflow-auto bg-neutral-700 p-4 sm:p-8">
          {doc.scanUrl ? (
            isPdf ? (
              <iframe src={doc.scanUrl} title={doc.title} className="h-[75vh] w-full rounded bg-white" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doc.scanUrl} alt={doc.title} className="mx-auto max-w-full rounded shadow-lg" />
            )
          ) : (
            <div
              className="relative mx-auto aspect-[1/1.414] w-full max-w-md rotate-[-0.6deg] overflow-hidden rounded-sm p-6 text-neutral-800 shadow-xl sm:p-10"
              style={{
                background: "radial-gradient(circle at 30% 20%, #fbfaf6 0%, #f1eee4 60%, #e7e2d3 100%)",
                filter: "contrast(1.05) saturate(0.85)",
                fontFamily: "Georgia, 'Times New Roman', serif",
              }}
            >
              <div className="absolute inset-3 border-[3px] border-double border-[#7b6a3f]/60" />
              <div className="relative flex h-full flex-col">
                <div className="text-center">
                  <Anchor className="mx-auto h-10 w-10 text-[#1f3b63]" />
                  <p className="mt-2 text-[10px] uppercase tracking-[0.25em] text-neutral-600 sm:text-xs">{doc.issuingAuthority}</p>
                  <p lang="en" className="mt-4 text-sm font-bold uppercase leading-snug tracking-wide text-[#1f3b63] sm:text-lg">
                    {doc.title}
                  </p>
                </div>

                <div className="mt-6 space-y-1 text-center text-xs sm:text-sm">
                  <p className="italic text-neutral-600">{t("docs.scanCertifies")}</p>
                  <p className="text-base font-bold uppercase sm:text-xl">{crew ? `${crew.firstName} ${crew.lastName}` : "—"}</p>
                  {crew && (
                    <p className="text-neutral-600">
                      {t("docs.scanBorn")}: {formatDate(crew.birthDate, locale)} · {crew.nationality}
                    </p>
                  )}
                </div>

                <dl className="mt-auto grid grid-cols-2 gap-x-6 gap-y-2 text-[11px] sm:text-sm">
                  <div>
                    <dt className="text-neutral-500">{t("docs.no")}</dt>
                    <dd className="font-mono font-semibold">{doc.documentNo}</dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">{t("docs.issued")}</dt>
                    <dd className="font-semibold">{formatDate(doc.issuedAt, locale)}</dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">{t("docs.expires")}</dt>
                    <dd className="font-semibold">{doc.expiresAt ? formatDate(doc.expiresAt, locale) : t("expiry.none")}</dd>
                  </div>
                  <div className="relative">
                    <dt className="text-neutral-500">{t("docs.signature")}</dt>
                    <dd className="font-[cursive] text-lg italic text-[#1f3b63]">~ M. Yılmaz</dd>
                    <div className="absolute -right-2 -top-6 flex h-16 w-16 rotate-12 items-center justify-center rounded-full border-2 border-red-700/60 text-center text-[8px] font-bold uppercase leading-tight text-red-700/70 sm:h-20 sm:w-20 sm:text-[9px]">
                      {t("docs.stamp")}
                    </div>
                  </div>
                </dl>
              </div>
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="rotate-[-30deg] text-5xl font-black uppercase tracking-widest text-neutral-900/[0.06] sm:text-7xl">Demo</span>
              </div>
            </div>
          )}
        </div>
        {!doc.scanUrl && <p className="border-t px-4 py-2 text-xs text-muted-foreground">{t("docs.demoScanNote")}</p>}
      </div>
    </div>
  );
}
