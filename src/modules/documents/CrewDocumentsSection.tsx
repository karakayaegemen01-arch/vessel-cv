"use client";

import { ChevronDown, Paperclip } from "lucide-react";
import { useState } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/I18nProvider";
import { CERTIFICATE_TYPES, type CrewDocument, type CrewMember, type DocumentTypeCode } from "@/domain/types";
import { cn } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { DocumentScanViewer } from "./DocumentScanViewer";

const ORDER: DocumentTypeCode[] = ["passport", "seamans_book", "stcw", "coc", "medical", "residence"];

function AttachButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-7 shrink-0 gap-1 px-2 text-xs"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      title={t("docs.attachmentHint")}
    >
      <Paperclip className="h-3.5 w-3.5" />
      {t("docs.attachment")}
    </Button>
  );
}

/** Personelin belgeleri: tekil belgeler + açılır "Sertifikalar" satırı, her belgede "Ek" (taranmış hali). */
export function CrewDocumentsSection({ docs, crew, title }: { docs: CrewDocument[]; crew?: CrewMember; title?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<CrewDocument | null>(null);

  const certs = docs.filter((d) => CERTIFICATE_TYPES.includes(d.type)).sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"));
  const others = docs.filter((d) => !CERTIFICATE_TYPES.includes(d.type)).sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
  const worstCert = certs.find((c) => c.expiresAt)?.expiresAt ?? null;

  const before = others.filter((d) => ORDER.indexOf(d.type) < ORDER.indexOf("stcw"));
  const after = others.filter((d) => ORDER.indexOf(d.type) > ORDER.indexOf("coc"));

  const row = (d: CrewDocument) => (
    <li key={d.id} className="flex items-center justify-between gap-2 py-2">
      <span className="min-w-0">
        <span className="block truncate">{d.title}</span>
        <span className="font-mono text-xs text-muted-foreground">{d.documentNo}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <ExpiryChip expiresAt={d.expiresAt} />
        <AttachButton onClick={() => setViewing(d)} />
      </span>
    </li>
  );

  return (
    <section className="rounded-lg border p-4">
      <h3 className="mb-2 text-sm font-semibold">{title ?? t("fleet.detail.allDocs")}</h3>
      <ul className="divide-y text-sm">
        {before.map(row)}

        {certs.length > 0 && (
          <li className="py-1">
            <div
              className="-mx-2 flex cursor-pointer select-none items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-muted/60"
              onDoubleClick={() => setOpen((o) => !o)}
              title={t("docs.certsHint")}
            >
              <span className="flex items-center gap-2 font-medium">
                {t("docs.certificates")}
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{certs.length}</span>
              </span>
              <span className="flex items-center gap-2">
                {!open && <ExpiryChip expiresAt={worstCert} />}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  aria-expanded={open}
                  aria-label={t("docs.certificates")}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen((o) => !o);
                  }}
                  onDoubleClick={(e) => e.stopPropagation()}
                >
                  <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
                </Button>
              </span>
            </div>
            {open && <ul className="mt-1 divide-y rounded-md border bg-muted/20 px-3">{certs.map(row)}</ul>}
          </li>
        )}

        {after.map(row)}
      </ul>
      {docs.length === 0 && <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>}
      {viewing &&
        (viewing.file ? (
          <AttachedFileViewer file={viewing.file} onClose={() => setViewing(null)} />
        ) : (
          <DocumentScanViewer doc={viewing} crew={crew} onClose={() => setViewing(null)} />
        ))}
    </section>
  );
}
