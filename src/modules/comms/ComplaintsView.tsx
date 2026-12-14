"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/field";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { ComplaintStatus } from "@/domain/types";
import { cn, formatDateTime } from "@/lib/utils";
import { ComplaintStatusBadge } from "./ComplaintStatusBadge";
import { replyComplaint, setComplaintStatus } from "./service";

/** Ofis (yalnızca Admin): anonim şikayetler. Gönderen bilgisi sistemde hiç yoktur. */
export function ComplaintsView() {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<ComplaintStatus | "">("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reply, setReply] = useState("");

  const { data } = useRepoQuery((r) => r.complaints.list(), []);
  if (!data) return <Loading />;
  const rows = data.filter((c) => !filter || c.status === filter);
  const selected = rows.find((c) => c.id === selectedId) ?? rows[0];

  return (
    <>
      <PageHeader title={t("nav.complaints")} subtitle={t("complaint.officeSubtitle")} />
      <p className="mb-4 flex items-center gap-2 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        {t("complaint.officeAnonInfo")}
      </p>
      <div className="mb-4">
        <Select className="w-48" value={filter} onChange={(e) => setFilter(e.target.value as ComplaintStatus | "")}>
          <option value="">{t("complaint.allStatuses")}</option>
          {(["new", "reviewing", "closed"] as const).map((s) => (
            <option key={s} value={s}>
              {t(`complaint.status.${s}`)}
            </option>
          ))}
        </Select>
      </div>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <ul className="divide-y">
            {rows.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={cn("w-full px-4 py-3 text-left hover:bg-muted/60", selected?.id === c.id && "bg-accent")}
                >
                  <p className="flex items-center justify-between gap-2 text-sm font-medium">
                    <span className="truncate">{c.subject}</span>
                    <ComplaintStatusBadge status={c.status} />
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t(`complaint.categories.${c.category}`)} · {formatDateTime(c.createdAt, locale)}
                  </p>
                </button>
              </li>
            ))}
            {rows.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">{t("common.noItems")}</li>}
          </ul>
        </Card>
        {selected && (
          <Card className="space-y-3 p-4" data-testid="complaint-detail">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{selected.subject}</p>
                <p className="text-xs text-muted-foreground">
                  {t(`complaint.categories.${selected.category}`)} · {formatDateTime(selected.createdAt, locale)} · {t("complaint.sender")}:{" "}
                  <span className="font-medium">{t("complaint.anonymous")}</span> · {t("complaint.code")}:{" "}
                  <span className="font-mono">{selected.trackingCode}</span>
                </p>
              </div>
              <Select className="w-40" value={selected.status} onChange={(e) => setComplaintStatus(selected.id, e.target.value as ComplaintStatus)}>
                {(["new", "reviewing", "closed"] as const).map((s) => (
                  <option key={s} value={s}>
                    {t(`complaint.status.${s}`)}
                  </option>
                ))}
              </Select>
            </div>
            <p className="whitespace-pre-line rounded-md bg-muted/60 p-3 text-sm">{selected.body}</p>
            {selected.replies.map((r, i) => (
              <p
                key={i}
                className={
                  r.fromOffice ? "rounded-md border-l-4 border-primary bg-sky-50 p-2 text-sm dark:bg-sky-900/20" : "rounded-md bg-muted/60 p-2 text-sm"
                }
              >
                <span className="block text-xs font-semibold">
                  {r.fromOffice ? t("complaint.officeReply") : t("complaint.anonymous")} · {formatDateTime(r.createdAt, locale)}
                </span>
                {r.body}
              </p>
            ))}
            {selected.status !== "closed" && (
              <div className="space-y-2">
                <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t("complaint.replyPh")} />
                <div className="flex justify-end">
                  <Button
                    disabled={!reply.trim()}
                    onClick={async () => {
                      await replyComplaint(selected.id, reply.trim(), true);
                      setReply("");
                    }}
                  >
                    {t("complaint.reply")}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
