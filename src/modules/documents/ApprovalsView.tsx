"use client";

import { AlertTriangle, Check, RefreshCw, ScanText, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewDocument, CrewMember } from "@/domain/types";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import { InlineFilePreview } from "@/modules/files/InlineFilePreview";
import { DocStatusBadge } from "./DocStatusBadge";
import { approveDocument, identityChanges, personMismatches, rejectDocument, type ReviewPatch } from "./service";

/** Belge Onay Merkezi: personelin yüklediği belgeler yan yana önizleme ile onaylanır veya gerekçeyle reddedilir */
export function ApprovalsView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [view, setView] = useState<"pending" | "done">("pending");
  const [vesselFilter, setVesselFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [docs, crew, assignments, vessels, ranks] = await Promise.all([
      r.documents.list({ includePending: true }),
      r.crew.list(),
      r.assignments.list(),
      r.vessels.list(),
      r.reference.listRanks(),
    ]);
    return { docs, crew, assignments, vessels, ranks };
  }, []);

  const vesselOf = (crewId: string) =>
    data?.assignments.find((a) => a.crewId === crewId && a.status === "onboard")?.vesselId ??
    data?.assignments.find((a) => a.crewId === crewId && a.status === "planned")?.vesselId;

  const pending = (data?.docs ?? [])
    .filter((d) => d.status === "pending_review")
    .filter((d) => !vesselFilter || vesselOf(d.crewId) === vesselFilter)
    .sort((a, b) => (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""));
  const done = (data?.docs ?? [])
    .filter((d) => d.reviewedAt && (d.status === "approved" || d.status === "rejected" || d.status === "expired"))
    .filter((d) => !vesselFilter || vesselOf(d.crewId) === vesselFilter)
    .sort((a, b) => (b.reviewedAt ?? "").localeCompare(a.reviewedAt ?? ""));
  const list = view === "pending" ? pending : done;
  const selected = list.find((d) => d.id === selectedId) ?? (view === "pending" ? pending[0] : undefined);

  if (!data || !user) return <Loading />;

  const crewName = (id: string) => {
    const c = data.crew.find((x) => x.id === id);
    return c ? `${c.firstName} ${c.lastName}` : "—";
  };
  const rankCode = (id: string) => data.ranks.find((r) => r.id === data.crew.find((c) => c.id === id)?.rankId)?.code ?? "";
  const vesselName = (crewId: string) => data.vessels.find((v) => v.id === vesselOf(crewId))?.name ?? t("approvals.noVessel");

  return (
    <>
      <PageHeader title={t("nav.approvals")} subtitle={t("approvals.subtitle")} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border bg-card p-1">
          {(["pending", "done"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setView(k);
                setSelectedId(null);
              }}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium",
                view === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t(`approvals.tab.${k}`, { n: k === "pending" ? pending.length : done.length })}
            </button>
          ))}
        </div>
        <Select className="w-48" value={vesselFilter} onChange={(e) => setVesselFilter(e.target.value)}>
          <option value="">{t("contracts.allVessels")}</option>
          {data.vessels.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <ul className="divide-y">
            {list.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(d.id)}
                  className={cn("w-full px-4 py-3 text-left hover:bg-muted/60", selected?.id === d.id && "bg-accent")}
                >
                  <p className="flex items-center justify-between gap-2 text-sm font-medium">
                    <span className="truncate">{crewName(d.crewId)}</span>
                    {view === "done" ? <DocStatusBadge status={d.status} /> : d.replacesDocumentId && <Badge tone="blue">{t("myDocs.renewal")}</Badge>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {rankCode(d.crewId)} · {vesselName(d.crewId)}
                  </p>
                  <p className="truncate text-xs">{d.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {view === "pending"
                      ? d.submittedAt && formatDateTime(d.submittedAt, locale)
                      : `${d.reviewedBy ?? ""} · ${d.reviewedAt ? formatDateTime(d.reviewedAt, locale) : ""}`}
                  </p>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">{t("approvals.empty")}</li>}
          </ul>
        </Card>

        {selected ? (
          <ReviewPanel
            key={selected.id}
            doc={selected}
            crew={data.crew.find((c) => c.id === selected.crewId)}
            previous={selected.replacesDocumentId ? data.docs.find((d) => d.id === selected.replacesDocumentId) : undefined}
            header={`${crewName(selected.crewId)} · ${rankCode(selected.crewId)} · ${vesselName(selected.crewId)}`}
            readOnly={view === "done"}
            reviewer={user.fullName}
            onDone={() => setSelectedId(null)}
          />
        ) : (
          <Card className="flex items-center justify-center p-10 text-sm text-muted-foreground">{t("approvals.pick")}</Card>
        )}
      </div>
    </>
  );
}

function ReviewPanel({
  doc,
  crew,
  previous,
  header,
  readOnly,
  reviewer,
  onDone,
}: {
  doc: CrewDocument;
  crew?: CrewMember;
  previous?: CrewDocument;
  header: string;
  readOnly: boolean;
  reviewer: string;
  onDone: () => void;
}) {
  const { t, locale } = useI18n();
  const [form, setForm] = useState<ReviewPatch>({
    title: doc.title,
    documentNo: doc.documentNo,
    issuedAt: doc.issuedAt,
    expiresAt: doc.expiresAt,
    issuingAuthority: doc.issuingAuthority,
  });
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setRejecting(false);
  }, [doc.id]);
  const set = (k: keyof ReviewPatch, v: string | null) => setForm((f) => ({ ...f, [k]: v }));
  const changes = identityChanges(doc.extracted, crew);
  const mismatches = personMismatches(doc.extracted, crew);
  const [applyIdentity, setApplyIdentity] = useState(true);

  return (
    <Card className="grid gap-4 p-4 lg:grid-cols-[1.3fr_1fr]">
      <InlineFilePreview file={doc.file} className="min-h-[480px]" />
      <div className="space-y-3">
        <div>
          <p className="text-xs text-muted-foreground">{header}</p>
          <p className="font-semibold">{t(`myDocs.types.${doc.type}`)}</p>
          {doc.replacesDocumentId && <Badge tone="blue">{t("myDocs.renewal")}</Badge>}
        </div>
        <Field label={t("myDocs.title")}>
          <Input value={form.title} disabled={readOnly} onChange={(e) => set("title", e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("docs.no")}>
            <Input value={form.documentNo} disabled={readOnly} onChange={(e) => set("documentNo", e.target.value)} />
          </Field>
          <Field label={t("myDocs.authority")}>
            <Input value={form.issuingAuthority} disabled={readOnly} onChange={(e) => set("issuingAuthority", e.target.value)} />
          </Field>
          <Field label={t("docs.issued")}>
            <Input type="date" value={form.issuedAt} disabled={readOnly} onChange={(e) => set("issuedAt", e.target.value)} />
          </Field>
          <Field label={t("docs.expires")}>
            <Input type="date" value={form.expiresAt ?? ""} disabled={readOnly} onChange={(e) => set("expiresAt", e.target.value || null)} />
          </Field>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {t("approvals.newExpiry")}: <ExpiryChip expiresAt={form.expiresAt} />
        </div>

        {doc.extracted && (
          <div className="space-y-2 rounded-lg border p-3 text-xs" data-testid="extracted-panel">
            <p className="flex items-center gap-1 font-semibold">
              <ScanText className="h-3.5 w-3.5" />
              {t(`autoRead.source.${doc.extracted.source}`)}
            </p>
            {mismatches.map((m) => (
              <p key={m} className="flex items-center gap-1 text-red-600">
                <AlertTriangle className="h-3.5 w-3.5" />
                {t(`autoRead.mismatch.${m}`)}
                {m === "name" && doc.extracted?.person && ` (${doc.extracted.person.givenNames ?? ""} ${doc.extracted.person.surname ?? ""})`}
                {m === "birthDate" && doc.extracted?.person?.birthDate && ` (${formatDate(doc.extracted.person.birthDate, locale)})`}
              </p>
            ))}
            {changes.length > 0 ? (
              <>
                <p className="text-muted-foreground">{t("autoRead.profileChanges")}</p>
                <ul className="space-y-0.5">
                  {changes.map((c) => (
                    <li key={c.key}>
                      <span className="text-muted-foreground">{t(`autoRead.fields.${c.key}`)}:</span>{" "}
                      {c.from ? <s className="text-muted-foreground">{c.from}</s> : null} <b>{c.to}</b>
                    </li>
                  ))}
                </ul>
                {!readOnly && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={applyIdentity} onChange={(e) => setApplyIdentity(e.target.checked)} />
                    {t("autoRead.applyToProfile")}
                  </label>
                )}
              </>
            ) : (
              mismatches.length === 0 && <p className="text-muted-foreground">{t("autoRead.matchesProfile")}</p>
            )}
          </div>
        )}

        {previous && (
          <div className="rounded-lg border border-dashed p-3 text-xs">
            <p className="mb-1 flex items-center gap-1 font-semibold">
              <RefreshCw className="h-3.5 w-3.5" />
              {t("approvals.replaces")}
            </p>
            <p>
              {previous.documentNo} · {formatDate(previous.issuedAt, locale)} –{" "}
              {previous.expiresAt ? formatDate(previous.expiresAt, locale) : t("common.noExpiry")}
            </p>
            <div className="mt-1">
              <ExpiryChip expiresAt={previous.expiresAt} />
            </div>
          </div>
        )}

        {readOnly ? (
          doc.reviewNote && <p className="text-sm text-red-600">{t("myDocs.rejectReason", { note: doc.reviewNote })}</p>
        ) : rejecting ? (
          <div className="space-y-2">
            <Field label={t("approvals.reason")}>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("approvals.reasonPh")} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setRejecting(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                className="bg-red-600 text-white"
                disabled={!reason.trim() || busy}
                onClick={async () => {
                  setBusy(true);
                  await rejectDocument(doc.id, reason.trim(), reviewer);
                  onDone();
                }}
              >
                {t("approvals.confirmReject")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRejecting(true)}>
              <X className="h-4 w-4" />
              {t("approvals.reject")}
            </Button>
            <Button
              disabled={busy || !form.title || !form.documentNo || !form.issuedAt}
              onClick={async () => {
                setBusy(true);
                await approveDocument(doc.id, form, reviewer, applyIdentity);
                onDone();
              }}
            >
              <Check className="h-4 w-4" />
              {t("approvals.approve")}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
