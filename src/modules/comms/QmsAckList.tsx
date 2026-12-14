"use client";

import { BookOpenCheck, CheckCircle2, Paperclip } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile } from "@/domain/types";
import { formatDateTime } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { isInAudience } from "./audience";
import { acknowledgeQms } from "./service";

/** Personel / kaptan: kendisine gönderilen QMS dokümanlarını okuyup "Okudum, onaylıyorum" der */
export function QmsAckList() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [viewing, setViewing] = useState<AttachedFile | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const { data } = useRepoQuery(async (r) => {
    const [docs, assignments] = await Promise.all([r.qms.list(), r.assignments.list()]);
    return { docs, assignments };
  }, []);
  if (!data || !user) return <Loading />;

  const mine = data.docs.filter((d) => !d.archived && isInAudience(user, data.assignments, d.vesselIds));
  const pending = mine.filter((d) => !d.acks[user.id]);
  const done = mine.filter((d) => d.acks[user.id]);

  return (
    <>
      <PageHeader title={t("qmsDocs.myTitle")} subtitle={t("qmsDocs.mySubtitle", { n: pending.length })} />
      <div className="space-y-3">
        {[...pending, ...done].map((d) => {
          const acked = d.acks[user.id];
          return (
            <Card key={d.id} className="p-4" data-qms={d.code}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium">
                    <BookOpenCheck className="h-4 w-4 text-primary" />
                    {d.code} · {d.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {d.revision} · {formatDateTime(d.publishedAt, locale)}
                  </p>
                </div>
                {acked ? (
                  <Badge tone="green">{t("qmsDocs.ackedAt", { date: formatDateTime(acked, locale) })}</Badge>
                ) : (
                  <Badge tone="yellow">{t("qmsDocs.awaiting")}</Badge>
                )}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{d.summary}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {d.file && (
                  <Button variant="outline" size="sm" onClick={() => setViewing(d.file!)}>
                    <Paperclip className="h-3.5 w-3.5" />
                    {t("qmsDocs.open")}
                  </Button>
                )}
                {!acked && (
                  <>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={!!checked[d.id]} onChange={(e) => setChecked((c) => ({ ...c, [d.id]: e.target.checked }))} />
                      {t("qmsDocs.confirmText")}
                    </label>
                    <Button size="sm" disabled={!checked[d.id]} onClick={() => acknowledgeQms(d.id, user.id)}>
                      <CheckCircle2 className="h-4 w-4" />
                      {t("qmsDocs.ack")}
                    </Button>
                  </>
                )}
              </div>
            </Card>
          );
        })}
        {mine.length === 0 && <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>}
      </div>
      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
