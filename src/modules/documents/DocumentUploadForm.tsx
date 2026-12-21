"use client";

import { AlertTriangle, Loader2, ScanText, Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile, CrewDocument, DocumentTypeCode } from "@/domain/types";
import { fileProblem } from "@/lib/ai/limits";
import { cn } from "@/lib/utils";
import { InlineFilePreview } from "@/modules/files/InlineFilePreview";
import { readDocument, type ReadStage } from "./extract/readDocument";
import type { ExtractedDocument } from "./extract/types";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { submitDocument } from "./service";

export const DOC_TYPES: DocumentTypeCode[] = ["passport", "seamans_book", "stcw", "coc", "medical", "residence"];

/**
 * Belge yükleme formu. Dosya seçilince belge otomatik okunur ve alanlar doldurulur
 * (emin olunmayan alanlar sarı gösterilir); personel kontrol edip gönderir.
 * renew verilirse eski belgenin yenilemesi olarak gönderilir.
 */
export function DocumentUploadForm({
  crewId,
  userId,
  userName,
  renew,
  onDone,
  onCancel,
}: {
  crewId: string;
  userId: string;
  userName: string;
  renew?: CrewDocument;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const [type, setType] = useState<DocumentTypeCode>(renew?.type ?? "passport");
  const [title, setTitle] = useState(renew?.title ?? t("myDocs.defaultTitle.passport"));
  const [documentNo, setDocumentNo] = useState("");
  const [issuedAt, setIssuedAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [noExpiry, setNoExpiry] = useState(false);
  const [authority, setAuthority] = useState(renew?.issuingAuthority ?? "");
  const [file, setFile] = useState<AttachedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<{ stage: ReadStage; progress?: number } | null>(null);
  const [extracted, setExtracted] = useState<ExtractedDocument | null | undefined>(undefined);
  const [autoFields, setAutoFields] = useState<Set<string>>(new Set());

  const lowSet = new Set(extracted?.low ?? []);
  const hl = (k: string) =>
    cn(
      autoFields.has(k) && (lowSet.has(k) ? "border-amber-400 bg-amber-50 dark:bg-amber-900/20" : "border-emerald-400 bg-emerald-50/60 dark:bg-emerald-900/20"),
    );

  async function onPick(f: File) {
    const problem = fileProblem(f);
    if (problem) return setError(t(`autoRead.problem.${problem}`));
    setFile(await readAttachedFile(f));
    setError(null);
    setExtracted(undefined);
    setAutoFields(new Set());
    setReading({ stage: "ai" });
    const x = await readDocument(f, (stage, progress) => setReading({ stage, progress }));
    setReading(null);
    setExtracted(x);
    if (!x) return;
    const filled = new Set<string>();
    // Yenilemede tür sabit kalır; yeni belgede okunan tür seçilir
    if (!renew && x.type) {
      setType(x.type);
      filled.add("type");
      setTitle(x.title ?? t(`myDocs.defaultTitle.${x.type}`));
      filled.add("title");
    } else if (x.title && (!renew || x.type === renew.type)) {
      setTitle(x.title);
      filled.add("title");
    }
    if (x.documentNo) (setDocumentNo(x.documentNo), filled.add("documentNo"));
    if (x.issuedAt) (setIssuedAt(x.issuedAt), filled.add("issuedAt"));
    if (x.expiresAt === null) (setNoExpiry(true), setExpiresAt(""), filled.add("expiresAt"));
    else if (x.expiresAt) (setNoExpiry(false), setExpiresAt(x.expiresAt), filled.add("expiresAt"));
    if (x.issuingAuthority) (setAuthority(x.issuingAuthority), filled.add("issuingAuthority"));
    setAutoFields(filled);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return setError(t("myDocs.fileRequired"));
    if (!noExpiry && expiresAt && issuedAt && expiresAt <= issuedAt) return setError(t("myDocs.expiryBeforeIssue"));
    setBusy(true);
    await submitDocument(
      {
        crewId,
        type,
        title: title.trim(),
        documentNo: documentNo.trim(),
        issuedAt,
        expiresAt: noExpiry ? null : expiresAt,
        issuingAuthority: authority.trim(),
        file,
        replacesDocumentId: renew?.id,
        extracted: extracted ? { source: extracted.source, person: extracted.person, identity: extracted.identity, low: extracted.low } : undefined,
      },
      userId,
      userName,
    );
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className={cn("gap-5", file ? "grid lg:grid-cols-[1fr_1.1fr]" : "block")}>
      {/* Belge ile okunan bilgiler yan yana: personel kontrol ederken belgeye bakabilsin */}
      {file && <InlineFilePreview file={file} className="hidden min-h-[520px] lg:block" />}
      <div className="space-y-4">
        {renew && (
          <p className="rounded-md bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-900/30 dark:text-sky-200">{t("myDocs.renewInfo", { title: renew.title })}</p>
        )}
        <Field label={t("myDocs.file")} hint={t("myDocs.fileHint")}>
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-3 text-sm hover:bg-muted">
            <Upload className="h-4 w-4 text-primary" />
            <span className="truncate">{file ? file.name : t("myDocs.pickFile")}</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              capture="environment"
              data-testid="doc-file"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await onPick(f);
              }}
            />
          </label>
        </Field>
        {reading && (
          <p className="flex items-center gap-2 rounded-md bg-muted p-3 text-sm" data-testid="doc-reading">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t(`autoRead.stage.${reading.stage}`)}
            {reading.progress !== undefined && reading.progress > 0 && ` %${Math.round(reading.progress * 100)}`}
          </p>
        )}
        {!reading && extracted && (
          <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200" data-testid="doc-read-ok">
            <p className="flex items-center gap-2 font-medium">
              <ScanText className="h-4 w-4" />
              {t("autoRead.done", { n: autoFields.size })} · {t(`autoRead.source.${extracted.source}`)}
            </p>
            <p className="mt-1 text-xs">{t(lowSet.size ? "autoRead.checkYellow" : "autoRead.checkAll")}</p>
            {renew && extracted.type && extracted.type !== renew.type && (
              <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
                <AlertTriangle className="h-3.5 w-3.5" />
                {t("autoRead.typeDiffers", { type: t(`myDocs.types.${extracted.type}`) })}
              </p>
            )}
            {extracted.identity && Object.keys(extracted.identity).length > 0 && <p className="mt-1 text-xs">{t("autoRead.identityNote")}</p>}
          </div>
        )}
        {!reading && extracted === null && file && (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200" data-testid="doc-read-fail">
            {t("autoRead.failed")}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("myDocs.type")}>
            <Select
              value={type}
              className={hl("type")}
              disabled={!!renew}
              onChange={(e) => {
                const v = e.target.value as DocumentTypeCode;
                setType(v);
                setTitle(t(`myDocs.defaultTitle.${v}`));
              }}
            >
              {DOC_TYPES.map((d) => (
                <option key={d} value={d}>
                  {t(`myDocs.types.${d}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("myDocs.title")}>
            <Input required className={hl("title")} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label={t("docs.no")}>
            <Input required data-testid="doc-no" className={hl("documentNo")} value={documentNo} onChange={(e) => setDocumentNo(e.target.value)} />
          </Field>
          <Field label={t("myDocs.authority")}>
            <Input required className={hl("issuingAuthority")} value={authority} onChange={(e) => setAuthority(e.target.value)} />
          </Field>
          <Field label={t("docs.issued")}>
            <Input type="date" required data-testid="doc-issued" className={hl("issuedAt")} value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} />
          </Field>
          <Field label={t("docs.expires")}>
            <Input
              type="date"
              required={!noExpiry}
              disabled={noExpiry}
              data-testid="doc-expires"
              className={hl("expiresAt")}
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
            <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={noExpiry} onChange={(e) => setNoExpiry(e.target.checked)} />
              {t("common.noExpiry")}
            </label>
          </Field>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={busy || !!reading}>
            {t("myDocs.send")}
          </Button>
        </div>
      </div>
    </form>
  );
}
