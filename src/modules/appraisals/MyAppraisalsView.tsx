"use client";

import { CheckCircle2, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Appraisal } from "@/domain/types";
import { formatDate } from "@/lib/utils";
import { AppraisalDetail, OverallScore, RecommendationBadge } from "./AppraisalDetail";
import { acknowledgeAppraisal } from "./service";

/** Mürettebat portalı: kendi değerlendirmeleri, okuyup görüş ekleme */
export function MyAppraisalsView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const crewId = user?.crewMemberId ?? "";
  const [openId, setOpenId] = useState<string | null>(null);

  const { data } = useRepoQuery(
    async (r) => {
      const [appraisals, member, ranks, vessels] = await Promise.all([
        r.appraisals.list({ crewId }),
        r.crew.getById(crewId),
        r.reference.listRanks(),
        r.vessels.list({ includeArchived: true }),
      ]);
      return { appraisals, member, ranks, vessels };
    },
    [crewId],
  );
  if (!data) return <Loading />;
  const open = data.appraisals.find((a) => a.id === openId);
  const avg = data.appraisals.length ? data.appraisals.reduce((s, a) => s + a.overall, 0) / data.appraisals.length : 0;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("nav.appraisals")}</h1>
      {data.appraisals.length > 0 && (
        <Card>
          <CardContent className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">{t("appraisal.myAverage", { n: data.appraisals.length })}</p>
              <OverallScore value={Math.round(avg * 10) / 10} />
            </div>
            <RecommendationBadge rec={data.appraisals[0].recommendation} />
          </CardContent>
        </Card>
      )}
      <Card>
        {data.appraisals.length === 0 ? (
          <CardContent className="text-sm text-muted-foreground">{t("appraisal.myEmpty")}</CardContent>
        ) : (
          <ul className="divide-y">
            {data.appraisals.map((a) => (
              <li key={a.id}>
                <button onClick={() => setOpenId(a.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/40">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {data.vessels.find((v) => v.id === a.vesselId)?.name} • {t(`appraisal.reason.${a.reason}`)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(a.periodFrom, locale)} – {formatDate(a.periodTo, locale)} • {a.evaluatorName}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <OverallScore value={a.overall} />
                    {!a.crewAck && <Badge tone="orange">{t("appraisal.readIt")}</Badge>}
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog open={!!open} onClose={() => setOpenId(null)} title={<span className="font-display text-lg font-bold">{t("appraisal.detailTitle")}</span>}>
        {open && (
          <AppraisalDetail
            a={open}
            crew={data.member ?? undefined}
            rank={data.ranks.find((r) => r.id === open.rankId)}
            vessel={data.vessels.find((v) => v.id === open.vesselId)}
            footer={!open.crewAck ? <AckForm a={open} /> : undefined}
          />
        )}
      </Dialog>
    </div>
  );
}

function AckForm({ a }: { a: Appraisal }) {
  const { t } = useI18n();
  const [comment, setComment] = useState("");
  return (
    <div className="w-full space-y-2 rounded-sm border border-primary/40 bg-primary/5 p-3">
      <p className="text-sm font-semibold">{t("appraisal.ackTitle")}</p>
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t("appraisal.ackPlaceholder")} />
      <Button onClick={() => acknowledgeAppraisal(a, comment)}>
        <CheckCircle2 className="h-4 w-4" />
        {t("appraisal.ack")}
      </Button>
    </div>
  );
}
