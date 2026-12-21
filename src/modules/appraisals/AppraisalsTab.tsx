"use client";

import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewMember, Rank, Vessel } from "@/domain/types";
import { formatDate } from "@/lib/utils";
import { AppraisalDetail, OverallScore, RecommendationBadge } from "./AppraisalDetail";

/** Personel profilinde performans geçmişi */
export function AppraisalsTab({ member, ranks, vessels }: { member: CrewMember; ranks: Rank[]; vessels: Vessel[] }) {
  const { t, locale } = useI18n();
  const { user, role } = useSession();
  const [openId, setOpenId] = useState<string | null>(null);
  const { data } = useRepoQuery((r) => r.appraisals.list({ crewId: member.id }), [member.id]);
  if (!data) return <Loading />;
  const visible = role === "vessel" ? data.filter((a) => a.vesselId === user?.vesselId) : data;
  const open = visible.find((a) => a.id === openId);
  const avg = visible.length ? Math.round((visible.reduce((s, a) => s + a.overall, 0) / visible.length) * 10) / 10 : 0;

  if (!visible.length)
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">{t("appraisal.empty")}</CardContent>
      </Card>
    );
  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs text-muted-foreground">{t("appraisal.average")}</p>
            <OverallScore value={avg} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("appraisal.lastRec")}</p>
            <RecommendationBadge rec={visible[0].recommendation} />
          </div>
          <p className="text-sm text-muted-foreground">{t("appraisal.count", { n: visible.length })}</p>
        </CardContent>
      </Card>
      <Card>
        <ul className="divide-y">
          {visible.map((a) => (
            <li key={a.id}>
              <button onClick={() => setOpenId(a.id)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-muted/40">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {vessels.find((v) => v.id === a.vesselId)?.name} • {ranks.find((r) => r.id === a.rankId)?.code} • {t(`appraisal.reason.${a.reason}`)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(a.periodFrom, locale)} – {formatDate(a.periodTo, locale)} • {a.evaluatorName}
                  </p>
                </div>
                <OverallScore value={a.overall} />
                <RecommendationBadge rec={a.recommendation} />
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <Dialog open={!!open} onClose={() => setOpenId(null)} title={<span className="font-display text-lg font-bold">{t("appraisal.detailTitle")}</span>}>
        {open && (
          <AppraisalDetail
            a={open}
            crew={member}
            rank={ranks.find((r) => r.id === open.rankId)}
            vessel={vessels.find((v) => v.id === open.vesselId)}
            officeNoteBy={role === "admin" || role === "crewing" ? user?.fullName : undefined}
          />
        )}
      </Dialog>
    </div>
  );
}
