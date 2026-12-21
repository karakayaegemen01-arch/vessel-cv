"use client";

import { Paperclip, Plus, RefreshCw, Undo2 } from "lucide-react";
import { useState } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewDocument } from "@/domain/types";
import { formatDate, formatDateTime } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { DocStatusBadge } from "./DocStatusBadge";
import { DocumentScanViewer } from "./DocumentScanViewer";
import { DOC_TYPES, DocumentUploadForm } from "./DocumentUploadForm";
import { withdrawDocument } from "./service";

/** Personelin kendi belgeleri: durum takibi, yeni belge ve yenileme yükleme */
export function MyDocumentsView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const crewId = user?.crewMemberId ?? "";
  const [uploading, setUploading] = useState<{ renew?: CrewDocument } | null>(null);
  const [viewing, setViewing] = useState<CrewDocument | null>(null);

  const { data } = useRepoQuery(
    async (r) => {
      const [docs, member] = await Promise.all([r.documents.list({ crewId, includePending: true }), r.crew.getById(crewId)]);
      return { docs, member };
    },
    [crewId],
  );
  if (!data || !user) return <Loading />;

  const inReview = data.docs.filter((d) => d.status === "pending_review" || d.status === "rejected");
  const valid = data.docs
    .filter((d) => d.status === "approved" || d.status === "expired")
    .sort((a, b) => DOC_TYPES.indexOf(a.type) - DOC_TYPES.indexOf(b.type) || (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"));
  const renewing = new Set(inReview.filter((d) => d.status === "pending_review").map((d) => d.replacesDocumentId));

  return (
    <>
      <PageHeader
        title={t("nav.documents")}
        subtitle={t("myDocs.subtitle")}
        actions={
          <Button onClick={() => setUploading({})}>
            <Plus className="h-4 w-4" />
            {t("myDocs.upload")}
          </Button>
        }
      />

      {inReview.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 text-sm font-semibold">{t("myDocs.inReview")}</h2>
          <div className="space-y-2">
            {inReview.map((d) => (
              <Card key={d.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{d.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {d.documentNo} · {t("myDocs.sentAt", { date: d.submittedAt ? formatDateTime(d.submittedAt, locale) : "—" })}
                      {d.replacesDocumentId && ` · ${t("myDocs.renewal")}`}
                    </p>
                    {d.status === "rejected" && d.reviewNote && <p className="mt-1 text-sm text-red-600">{t("myDocs.rejectReason", { note: d.reviewNote })}</p>}
                  </div>
                  <DocStatusBadge status={d.status} />
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {d.file && (
                    <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setViewing(d)}>
                      <Paperclip className="h-3.5 w-3.5" />
                      {t("docs.attachment")}
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => withdrawDocument(d.id)}>
                    <Undo2 className="h-3.5 w-3.5" />
                    {d.status === "rejected" ? t("common.delete") : t("myDocs.withdraw")}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      <h2 className="mb-2 text-sm font-semibold">{t("myDocs.valid")}</h2>
      <Card>
        <ul className="divide-y">
          {valid.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{d.title}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{d.documentNo}</span> · {d.issuingAuthority} · {formatDate(d.issuedAt, locale)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <ExpiryChip expiresAt={d.expiresAt} />
                <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setViewing(d)}>
                  <Paperclip className="h-3.5 w-3.5" />
                  {t("docs.attachment")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs"
                  disabled={renewing.has(d.id)}
                  title={renewing.has(d.id) ? t("myDocs.renewPending") : undefined}
                  onClick={() => setUploading({ renew: d })}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {renewing.has(d.id) ? t("myDocs.renewPending") : t("myDocs.renew")}
                </Button>
              </div>
            </li>
          ))}
          {valid.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">{t("common.noItems")}</li>}
        </ul>
      </Card>

      {uploading && (
        <Dialog
          wide
          open
          onClose={() => setUploading(null)}
          title={<p className="font-semibold">{uploading.renew ? t("myDocs.renew") : t("myDocs.upload")}</p>}
        >
          <DocumentUploadForm
            crewId={crewId}
            userId={user.id}
            userName={user.fullName}
            renew={uploading.renew}
            onCancel={() => setUploading(null)}
            onDone={() => setUploading(null)}
          />
        </Dialog>
      )}
      {viewing &&
        (viewing.file ? (
          <AttachedFileViewer file={viewing.file} onClose={() => setViewing(null)} />
        ) : (
          <DocumentScanViewer doc={viewing} crew={data.member ?? undefined} onClose={() => setViewing(null)} />
        ))}
    </>
  );
}
