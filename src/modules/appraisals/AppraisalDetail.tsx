"use client";

import { FileDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Appraisal, AppraisalRecommendation, CrewMember, Rank, Vessel } from "@/domain/types";
import { cn, formatDate } from "@/lib/utils";
import { CRITERIA, scoreTone } from "./criteria";
import { downloadAppraisalPdf } from "./pdf";
import { saveOfficeNote } from "./service";

const recTone: Record<AppraisalRecommendation, BadgeTone> = { promote: "green", re_employ: "blue", not_recommended: "red" };

export function RecommendationBadge({ rec }: { rec: AppraisalRecommendation }) {
  const { t } = useI18n();
  return <Badge tone={recTone[rec]}>{t(`appraisal.rec.${rec}`)}</Badge>;
}

/** 5 parçalı puan çubuğu */
export function ScoreBar({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex gap-0.5", className)} aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn("h-2.5 w-4 rounded-[1px]", i <= Math.round(value) ? scoreTone(value) : "bg-muted-foreground/20")} />
      ))}
    </span>
  );
}

export function OverallScore({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-display text-lg font-bold tabular-nums">{value.toFixed(1)}</span>
      <ScoreBar value={value} />
    </span>
  );
}

export function AppraisalDetail({
  a,
  crew,
  rank,
  vessel,
  officeNoteBy,
  footer,
}: {
  a: Appraisal;
  crew?: CrewMember;
  rank?: Rank;
  vessel?: Vessel;
  /** Ofis kullanıcısı ise not ekleyebilir */
  officeNoteBy?: string;
  footer?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const [note, setNote] = useState(a.officeNote?.note ?? "");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-xl font-bold">{crew ? `${crew.firstName} ${crew.lastName}` : ""}</p>
          <p className="text-sm text-muted-foreground">
            {rank?.code} • {vessel?.name} • {t(`appraisal.reason.${a.reason}`)}
          </p>
          <p className="text-sm text-muted-foreground">
            {formatDate(a.periodFrom, locale)} – {formatDate(a.periodTo, locale)} • {a.evaluatorName}
          </p>
        </div>
        <div className="text-right">
          <OverallScore value={a.overall} />
          <div className="mt-1">
            <RecommendationBadge rec={a.recommendation} />
          </div>
        </div>
      </div>

      <div className="divide-y rounded-sm border">
        {CRITERIA.map((c) => (
          <div key={c} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span>{t(`appraisal.crit.${c}`)}</span>
            {a.scores[c] > 0 ? (
              <span className="flex items-center gap-2">
                <ScoreBar value={a.scores[c]} />
                <span className="w-4 text-right font-semibold tabular-nums">{a.scores[c]}</span>
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">{t("appraisal.na")}</span>
            )}
          </div>
        ))}
      </div>

      {(
        [
          ["strengths", a.strengths],
          ["improvements", a.improvements],
          ["training", a.training],
        ] as const
      ).map(([k, v]) =>
        v ? (
          <div key={k}>
            <p className="text-xs font-semibold text-muted-foreground">{t(`appraisal.${k}`)}</p>
            <p className="text-sm">{v}</p>
          </div>
        ) : null,
      )}

      <div className="rounded-sm border bg-muted/40 p-3 text-sm">
        <p className="text-xs font-semibold text-muted-foreground">{t("appraisal.crewComment")}</p>
        {a.crewAck ? (
          <p>
            {a.crewAck.comment ?? t("appraisal.ackOnly")}{" "}
            <span className="text-xs text-muted-foreground">• {formatDate(a.crewAck.at.slice(0, 10), locale)}</span>
          </p>
        ) : (
          <p className="text-muted-foreground">{t("appraisal.notAcked")}</p>
        )}
      </div>

      {officeNoteBy ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">{t("appraisal.officeNote")}</p>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("appraisal.officeNoteHint")} />
          <Button size="sm" variant="outline" onClick={() => saveOfficeNote(a, note, officeNoteBy)} disabled={note === (a.officeNote?.note ?? "")}>
            {t("common.save")}
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t pt-3">
        <Button variant="outline" onClick={() => downloadAppraisalPdf(a, { crew, rank, vessel }, !!officeNoteBy)}>
          <FileDown className="h-4 w-4" />
          {t("appraisal.pdf")}
        </Button>
        {footer}
      </div>
    </div>
  );
}
