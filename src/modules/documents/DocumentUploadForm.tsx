"use client";

import { Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile, CrewDocument, DocumentTypeCode } from "@/domain/types";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { submitDocument } from "./service";

export const DOC_TYPES: DocumentTypeCode[] = ["passport", "seamans_book", "stcw", "coc", "medical", "residence"];

/**
 * Belge yükleme formu (bu fazda elle doldurulur; Faz 4'te AI ile otomatik okunacak).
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
      },
      userId,
      userName,
    );
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {renew && (
        <p className="rounded-md bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-900/30 dark:text-sky-200">{t("myDocs.renewInfo", { title: renew.title })}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("myDocs.type")}>
          <Select
            value={type}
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
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label={t("docs.no")}>
          <Input required value={documentNo} onChange={(e) => setDocumentNo(e.target.value)} />
        </Field>
        <Field label={t("myDocs.authority")}>
          <Input required value={authority} onChange={(e) => setAuthority(e.target.value)} />
        </Field>
        <Field label={t("docs.issued")}>
          <Input type="date" required value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} />
        </Field>
        <Field label={t("docs.expires")}>
          <Input type="date" required={!noExpiry} disabled={noExpiry} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={noExpiry} onChange={(e) => setNoExpiry(e.target.checked)} />
            {t("common.noExpiry")}
          </label>
        </Field>
      </div>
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
              if (f) {
                setFile(await readAttachedFile(f));
                setError(null);
              }
            }}
          />
        </label>
      </Field>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={busy}>
          {t("myDocs.send")}
        </Button>
      </div>
    </form>
  );
}
