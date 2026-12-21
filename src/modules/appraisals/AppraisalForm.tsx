"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AppraisalCriterion, AppraisalReason, AppraisalRecommendation, Assignment, CrewMember, Rank, Vessel } from "@/domain/types";
import { cn, todayIso } from "@/lib/utils";
import { CRITERIA, emptyScores, isOfficer, overallOf } from "./criteria";
import { OverallScore } from "./AppraisalDetail";
import { createAppraisal } from "./service";

export interface Candidate {
  assignment: Assignment;
  crew: CrewMember;
  rank?: Rank;
  vessel?: Vessel;
}

const REASONS: AppraisalReason[] = ["sign_off", "periodic", "promotion", "special"];
const RECS: AppraisalRecommendation[] = ["promote", "re_employ", "not_recommended"];

export function AppraisalForm({
  candidates,
  initialAssignmentId,
  defaultEvaluator,
  onDone,
}: {
  candidates: Candidate[];
  initialAssignmentId?: string;
  defaultEvaluator: string;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const { user } = useSession();
  const [assignmentId, setAssignmentId] = useState(initialAssignmentId ?? "");
  const cand = candidates.find((c) => c.assignment.id === assignmentId);
  const [reason, setReason] = useState<AppraisalReason>(cand?.assignment.status === "completed" ? "sign_off" : "periodic");
  const [from, setFrom] = useState(cand?.assignment.signOnDate ?? "");
  const [to, setTo] = useState(cand?.assignment.actualSignOffDate ?? todayIso());
  const [scores, setScores] = useState<Record<AppraisalCriterion, number>>(emptyScores());
  const [rec, setRec] = useState<AppraisalRecommendation | "">("");
  const [strengths, setStrengths] = useState("");
  const [improvements, setImprovements] = useState("");
  const [training, setTraining] = useState("");
  const [evaluator, setEvaluator] = useState(defaultEvaluator);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const officer = isOfficer(cand?.rank);
  const missing = CRITERIA.filter((c) => scores[c] === 0 && (c !== "leadership" || officer));

  function pick(id: string) {
    setAssignmentId(id);
    const c = candidates.find((x) => x.assignment.id === id);
    if (c) {
      setFrom(c.assignment.signOnDate ?? "");
      setTo(c.assignment.actualSignOffDate ?? todayIso());
      setReason(c.assignment.status === "completed" ? "sign_off" : "periodic");
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!cand || !user) return;
    if (missing.length) return setError(t("appraisal.errScores"));
    if (!rec) return setError(t("appraisal.errRec"));
    if (rec === "not_recommended" && !improvements.trim()) return setError(t("appraisal.errReason"));
    setSaving(true);
    await createAppraisal(
      {
        crewId: cand.crew.id,
        vesselId: cand.assignment.vesselId,
        rankId: cand.assignment.rankId,
        assignmentId: cand.assignment.id,
        reason,
        periodFrom: from,
        periodTo: to,
        scores,
        recommendation: rec,
        strengths: strengths.trim() || undefined,
        improvements: improvements.trim() || undefined,
        training: training.trim() || undefined,
        evaluatorName: evaluator.trim() || user.fullName,
      },
      user,
    );
    setSaving(false);
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("appraisal.crew")} className="sm:col-span-2">
          <Select value={assignmentId} onChange={(e) => pick(e.target.value)} required>
            <option value="">{t("common.select")}</option>
            {candidates.map((c) => (
              <option key={c.assignment.id} value={c.assignment.id}>
                {c.crew.firstName} {c.crew.lastName} • {c.rank?.code} • {c.vessel?.name}
                {c.assignment.status === "completed" ? ` (${t("appraisal.signedOff")})` : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("appraisal.reasonLabel")}>
          <Select value={reason} onChange={(e) => setReason(e.target.value as AppraisalReason)}>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`appraisal.reason.${r}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("appraisal.evaluator")}>
          <Input value={evaluator} onChange={(e) => setEvaluator(e.target.value)} />
        </Field>
        <Field label={t("appraisal.from")}>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
        </Field>
        <Field label={t("appraisal.to")}>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} required />
        </Field>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">{t("appraisal.scores")}</p>
          {overallOf(scores) > 0 && <OverallScore value={overallOf(scores)} />}
        </div>
        <p className="mb-2 text-xs text-muted-foreground">{t("appraisal.scaleHint")}</p>
        <div className="divide-y rounded-sm border">
          {CRITERIA.map((c) => (
            <div key={c} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span className={cn("text-sm", error && scores[c] === 0 && (c !== "leadership" || officer) && "font-semibold text-red-700 dark:text-red-400")}>
                {t(`appraisal.crit.${c}`)}
              </span>
              <div className="flex gap-1">
                {c === "leadership" && !officer && (
                  <button
                    type="button"
                    onClick={() => setScores({ ...scores, leadership: 0 })}
                    className={cn(
                      "h-8 rounded-sm border px-2 text-xs",
                      scores.leadership === 0 ? "border-foreground bg-foreground text-background" : "hover:bg-muted",
                    )}
                  >
                    {t("appraisal.na")}
                  </button>
                )}
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    onClick={() => setScores({ ...scores, [c]: n })}
                    title={t(`appraisal.scale.${n}`)}
                    className={cn(
                      "h-8 w-8 rounded-sm border text-sm font-semibold tabular-nums",
                      scores[c] === n
                        ? n >= 4
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : n === 3
                            ? "border-amber-500 bg-amber-500 text-white"
                            : "border-red-600 bg-red-600 text-white"
                        : "hover:bg-muted",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("appraisal.strengths")}>
          <Textarea value={strengths} onChange={(e) => setStrengths(e.target.value)} />
        </Field>
        <Field label={t("appraisal.improvements")}>
          <Textarea value={improvements} onChange={(e) => setImprovements(e.target.value)} />
        </Field>
        <Field label={t("appraisal.training")}>
          <Textarea value={training} onChange={(e) => setTraining(e.target.value)} />
        </Field>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold">{t("appraisal.recommendation")}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {RECS.map((r) => (
            <button
              type="button"
              key={r}
              onClick={() => setRec(r)}
              className={cn(
                "rounded-sm border px-3 py-2 text-left text-sm",
                rec === r ? (r === "not_recommended" ? "border-red-600 bg-red-50 dark:bg-red-950/40" : "border-primary bg-primary/10") : "hover:bg-muted",
              )}
            >
              <span className="font-semibold">{t(`appraisal.rec.${r}`)}</span>
              <span className="block text-xs text-muted-foreground">{t(`appraisal.recHint.${r}`)}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      <div className="flex justify-end gap-2 border-t pt-3">
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={saving || !cand}>
          {t("appraisal.submit")}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t("appraisal.submitHint")}</p>
    </form>
  );
}
