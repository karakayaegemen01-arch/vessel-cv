"use client";

import { Copy, EyeOff, Search, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import { getRepositories } from "@/data/provider";
import type { Complaint, ComplaintCategory } from "@/domain/types";
import { formatDateTime } from "@/lib/utils";
import { ComplaintStatusBadge } from "./ComplaintStatusBadge";
import { replyComplaint, submitComplaint } from "./service";

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = ["safety", "harassment", "food", "work_hours", "management", "other"];

/**
 * Personel: anonim şikayet. Gönderen kişiye ait hiçbir bilgi kaydedilmez;
 * yanıtları görmek için yalnızca takip kodu kullanılır (kod bu cihazda da saklanmaz).
 */
export function ComplaintView() {
  const { t } = useI18n();
  const [category, setCategory] = useState<ComplaintCategory>("safety");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [found, setFound] = useState<Complaint | null | undefined>(undefined);
  const [followUp, setFollowUp] = useState("");

  async function lookup(c = code) {
    setFound(await getRepositories().complaints.findByCode(c));
  }

  return (
    <>
      <PageHeader title={t("nav.complaint")} subtitle={t("complaint.subtitle")} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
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
            {createdCode ? (
              <div className="space-y-3 rounded-lg border-2 border-dashed border-primary p-4 text-center">
                <p className="text-sm">{t("complaint.sent")}</p>
                <p className="font-mono text-2xl font-bold tracking-widest" data-testid="tracking-code">
                  {createdCode}
                </p>
                <p className="text-xs text-muted-foreground">{t("complaint.saveCode")}</p>
                <div className="flex justify-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => navigator.clipboard?.writeText(createdCode)}>
                    <Copy className="h-3.5 w-3.5" />
                    {t("complaint.copy")}
                  </Button>
                  <Button size="sm" onClick={() => setCreatedCode(null)}>
                    {t("complaint.another")}
                  </Button>
                </div>
              </div>
            ) : (
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  const c = await submitComplaint({ category, subject: subject.trim(), body: body.trim() });
                  setCreatedCode(c.trackingCode);
                  setSubject("");
                  setBody("");
                  setBusy(false);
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
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>
              <Search className="h-4 w-4 text-primary" />
              {t("complaint.track")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                lookup();
              }}
            >
              <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SK-XXXX-XXXX" className="font-mono" />
              <Button type="submit" disabled={!code.trim()}>
                {t("complaint.lookup")}
              </Button>
            </form>
            {found === null && <p className="text-sm text-red-600">{t("complaint.notFound")}</p>}
            {found && (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{found.subject}</p>
                    <p className="text-xs text-muted-foreground">
                      {t(`complaint.categories.${found.category}`)} · {formatDateTime(found.createdAt, "tr")}
                    </p>
                  </div>
                  <ComplaintStatusBadge status={found.status} />
                </div>
                <p className="rounded-md bg-muted/60 p-2 text-sm">{found.body}</p>
                {found.replies.map((r, i) => (
                  <p
                    key={i}
                    className={
                      r.fromOffice ? "rounded-md border-l-4 border-primary bg-sky-50 p-2 text-sm dark:bg-sky-900/20" : "rounded-md bg-muted/60 p-2 text-sm"
                    }
                  >
                    <span className="block text-xs font-semibold">
                      {r.fromOffice ? t("complaint.officeReply") : t("complaint.you")} · {formatDateTime(r.createdAt, "tr")}
                    </span>
                    {r.body}
                  </p>
                ))}
                {found.status !== "closed" && (
                  <div className="space-y-2">
                    <Textarea value={followUp} onChange={(e) => setFollowUp(e.target.value)} placeholder={t("complaint.followUpPh")} />
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        disabled={!followUp.trim()}
                        onClick={async () => {
                          await replyComplaint(found.id, followUp.trim(), false);
                          setFollowUp("");
                          lookup(found.trackingCode);
                        }}
                      >
                        {t("complaint.sendFollowUp")}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
