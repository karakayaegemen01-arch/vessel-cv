import type { Appraisal, AppraisalCriterion, Rank } from "@/domain/types";

export const CRITERIA: AppraisalCriterion[] = ["knowledge", "performance", "safety", "teamwork", "leadership", "discipline", "communication", "adaptability"];

/** Liderlik yalnızca zabitler için zorunlu; tayfalarda "uygulanamaz" seçilebilir */
export function isOfficer(rank?: Rank) {
  return !!rank && ["r-mstr", "r-co", "r-2o", "r-3o", "r-ce", "r-2e", "r-3e"].includes(rank.id);
}

export function overallOf(scores: Record<AppraisalCriterion, number>) {
  const vals = Object.values(scores).filter((x) => x > 0);
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0;
}

export function emptyScores(): Record<AppraisalCriterion, number> {
  return { knowledge: 0, performance: 0, safety: 0, teamwork: 0, leadership: 0, discipline: 0, communication: 0, adaptability: 0 };
}

/** Puan rengi (çubuk ve rozetler) */
export function scoreTone(n: number) {
  if (n >= 4) return "bg-emerald-600";
  if (n >= 3) return "bg-amber-500";
  return "bg-red-600";
}

export function latestAppraisal(list: Appraisal[], crewId: string) {
  return list.filter((a) => a.crewId === crewId).sort((a, b) => b.periodTo.localeCompare(a.periodTo))[0];
}
