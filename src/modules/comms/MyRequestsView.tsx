"use client";

import { Plus, Undo2 } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { RequestType } from "@/domain/types";
import { formatDate, formatDateTime, todayIso } from "@/lib/utils";
import { RequestStatusBadge } from "./RequestStatusBadge";
import { submitCrewRequest, withdrawRequest } from "./service";

/** Personel: ayrılış (izin), gemiye katılım ve diğer talepler */
export function MyRequestsView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const crewId = user?.crewMemberId ?? "";
  const [adding, setAdding] = useState(false);

  const { data } = useRepoQuery(
    async (r) => {
      const [requests, assignments] = await Promise.all([r.requests.list({ crewId }), r.assignments.list({ crewId })]);
      return { requests: requests.filter((x) => x.type !== "master_change"), assignments };
    },
    [crewId],
  );
  if (!data || !user) return <Loading />;
  const onboard = data.assignments.some((a) => a.status === "onboard");
  const types: RequestType[] = onboard ? ["sign_off", "other"] : ["sign_on", "other"];

  return (
    <>
      <PageHeader
        title={t("nav.portalRequests")}
        subtitle={t("req.mySubtitle")}
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" />
            {t("req.new")}
          </Button>
        }
      />
      <div className="space-y-3">
        {data.requests.map((r) => (
          <Card key={r.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">{t(`req.types.${r.type}`)}</p>
                <p className="text-xs text-muted-foreground">
                  {r.type !== "other" && `${t(`req.dateLabel.${r.type}`)}: ${formatDate(r.requestedDate, locale)} · `}
                  {t("req.sentAt", { date: formatDateTime(r.createdAt, locale) })}
                </p>
              </div>
              <RequestStatusBadge status={r.status} />
              {r.queued && <span className="text-xs font-semibold text-muted-foreground">{t("pwa.queued")}</span>}
            </div>
            <p className="mt-2 text-sm">{r.note}</p>
            {r.responseNote && (
              <p className="mt-2 rounded-md bg-muted/60 p-2 text-sm">
                <span className="font-medium">{t("req.officeReply")}:</span> {r.responseNote}
              </p>
            )}
            {r.status === "open" && (
              <div className="mt-2 flex justify-end">
                <Button variant="ghost" size="sm" onClick={() => withdrawRequest(r.id)}>
                  <Undo2 className="h-3.5 w-3.5" />
                  {t("req.withdraw")}
                </Button>
              </div>
            )}
          </Card>
        ))}
        {data.requests.length === 0 && <p className="text-sm text-muted-foreground">{t("req.none")}</p>}
      </div>
      {adding && (
        <Dialog open onClose={() => setAdding(false)} title={<p className="font-semibold">{t("req.new")}</p>}>
          <RequestForm
            types={types}
            onCancel={() => setAdding(false)}
            onSubmit={async (v) => {
              await submitCrewRequest({ crewId, ...v }, user);
              setAdding(false);
            }}
          />
        </Dialog>
      )}
    </>
  );
}

function RequestForm({
  types,
  onCancel,
  onSubmit,
}: {
  types: RequestType[];
  onCancel: () => void;
  onSubmit: (v: { type: RequestType; requestedDate: string; note: string }) => Promise<void>;
}) {
  const { t } = useI18n();
  const [type, setType] = useState<RequestType>(types[0]);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSubmit({ type, requestedDate: type === "other" ? todayIso() : date, note: note.trim() });
      }}
    >
      <Field label={t("req.type")}>
        <Select value={type} onChange={(e) => setType(e.target.value as RequestType)}>
          {types.map((x) => (
            <option key={x} value={x}>
              {t(`req.types.${x}`)}
            </option>
          ))}
        </Select>
      </Field>
      {type !== "other" && (
        <Field label={t(`req.dateLabel.${type}`)}>
          <Input type="date" required min={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      )}
      <Field label={t("req.note")}>
        <Textarea required value={note} onChange={(e) => setNote(e.target.value)} placeholder={t(`req.notePh.${type}`)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={busy}>
          {t("req.send")}
        </Button>
      </div>
    </form>
  );
}
