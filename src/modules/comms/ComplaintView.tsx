"use client";

import { ChevronDown, EyeOff, Inbox, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Complaint, ComplaintCategory } from "@/domain/types";
import { cn, formatDateTime } from "@/lib/utils";
import { ComplaintStatusBadge } from "./ComplaintStatusBadge";
import { complaintOwnerKey, replyComplaint, submitComplaint } from "./service";

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = ["safety", "harassment", "food", "work_hours", "management", "other"];

/**
 * Personel: anonim şikayet ve "Şikayetlerim".
 * Gönderenin kimliği saklanmaz; şikayetler yalnızca tek yönlü bir anahtarla gönderene eşlenir (ofis bu eşleşmeyi göremez).
 */
export function ComplaintView() {
  const { t } = useI18n();
  const { user } = useSession();
  const ownerKey = user ? complaintOwnerKey(user.id) : "";
  const [category, setCategory] = useState<ComplaintCategory>("safety");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const { data } = useRepoQuery((r) => r.complaints.listMine(ownerKey), [ownerKey]);
  if (!data || !user) return <Loading />;

  return (
    <>
      <PageHeader title={t("nav.complaint")} subtitle={t("complaint.subtitle")} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>
              <EyeOff className="h-4 w-4 text-primary" />
              {t("complaint.new")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="flex gap-2 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {t("complaint.anonInfo")}
            </p>
            {sent && <p className="rounded-md bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-900/30 dark:text-sky-200">{t("complaint.sent")}</p>}
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                await submitComplaint({ category, subject: subject.trim(), body: body.trim(), ownerKey });
                setSubject("");
                setBody("");
                setBusy(false);
                setSent(true);
              }}
            >
              <Field label={t("complaint.category")}>
                <Select value={category} onChange={(e) => setCategory(e.target.value as ComplaintCategory)}>
                  {COMPLAINT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`complaint.categories.${c}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("complaint.subject")}>
                <Input required value={subject} onChange={(e) => setSubject(e.target.value)} />
              </Field>
              <Field label={t("complaint.body")} hint={t("complaint.bodyHint")}>
                <Textarea required rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
              </Field>
              <div className="flex justify-end">
                <Button type="submit" disabled={busy}>
                  {t("complaint.send")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>
              <Inbox className="h-4 w-4 text-primary" />
              {t("complaint.mine", { n: data.length })}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.length === 0 && <p className="text-sm text-muted-foreground">{t("complaint.mineEmpty")}</p>}
            {data.map((c, i) => (
              <MyComplaint key={c.id} c={c} defaultOpen={i === 0} />
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function MyComplaint({ c, defaultOpen }: { c: Complaint; defaultOpen: boolean }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(defaultOpen);
  const [followUp, setFollowUp] = useState("");
  const officeReplies = c.replies.filter((r) => r.fromOffice).length;
  return (
    <div className="rounded-lg border" data-testid="my-complaint">
      <button type="button" className="flex w-full items-start justify-between gap-2 p-3 text-left" onClick={() => setOpen((o) => !o)}>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{c.subject}</p>
          <p className="text-xs text-muted-foreground">
            {t(`complaint.categories.${c.category}`)} · {formatDateTime(c.createdAt, locale)}
            {officeReplies > 0 && ` · ${t("complaint.replyCount", { n: officeReplies })}`}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1">
          <ComplaintStatusBadge status={c.status} />
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {open && (
        <div className="space-y-2 border-t p-3">
          <p className="whitespace-pre-line rounded-md bg-muted/60 p-2 text-sm">{c.body}</p>
          {c.replies.map((r, i) => (
            <p
              key={i}
              className={r.fromOffice ? "rounded-md border-l-4 border-primary bg-sky-50 p-2 text-sm dark:bg-sky-900/20" : "rounded-md bg-muted/60 p-2 text-sm"}
            >
              <span className="block text-xs font-semibold">
                {r.fromOffice ? t("complaint.officeReply") : t("complaint.you")} · {formatDateTime(r.createdAt, locale)}
              </span>
              {r.body}
            </p>
          ))}
          {c.status !== "closed" && (
            <div className="space-y-2">
              <Textarea value={followUp} onChange={(e) => setFollowUp(e.target.value)} placeholder={t("complaint.followUpPh")} />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={!followUp.trim()}
                  onClick={async () => {
                    await replyComplaint(c.id, followUp.trim(), false);
                    setFollowUp("");
                  }}
                >
                  {t("complaint.sendFollowUp")}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
