"use client";

import { ClipboardList, Plus } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AppraisalRecommendation } from "@/domain/types";
import { daysUntil, formatDate } from "@/lib/utils";
import { vesselScope } from "@/modules/scope";
import { AppraisalDetail, OverallScore, RecommendationBadge } from "./AppraisalDetail";
import { AppraisalForm, type Candidate } from "./AppraisalForm";

/** Ofis (tüm filo) ve gemi hesabı (kendi gemisi) için performans değerlendirmeleri */
export function AppraisalsView() {
  const { t, locale } = useI18n();
  const { user, role } = useSession();
  const scope = vesselScope(user);
  const isOffice = role === "admin" || role === "crewing";
  const [openId, setOpenId] = useState<string | null>(null);
  const [formFor, setFormFor] = useState<string | null>(null); // "" = boş form, assignmentId = önceden seçili
  const [vesselId, setVesselId] = useState("");
  const [rec, setRec] = useState<AppraisalRecommendation | "">("");
  const [q, setQ] = useState("");

  const { data } = useRepoQuery(
    async (r) => {
      const [appraisals, crew, ranks, vessels, assignments] = await Promise.all([
        r.appraisals.list({ vesselId: scope }),
        r.crew.list(),
        r.reference.listRanks(),
        r.vessels.list({ includeArchived: true }),
        r.assignments.list({ vesselId: scope }),
      ]);
      return { appraisals, crew, ranks, vessels, assignments };
    },
    [scope],
  );
  if (!data) return <Loading />;

  const crewById = new Map(data.crew.map((c) => [c.id, c]));
  const rankById = new Map(data.ranks.map((r) => [r.id, r]));
  const vesselById = new Map(data.vessels.map((v) => [v.id, v]));

  // Değerlendirilebilecek görevler: gemide olanlar ve son 90 günde ayrılanlar
  const candidates: Candidate[] = data.assignments
    .filter((a) => a.status === "onboard" || (a.status === "completed" && a.actualSignOffDate && daysUntil(a.actualSignOffDate) >= -90))
    .map((a) => ({ assignment: a, crew: crewById.get(a.crewId)!, rank: rankById.get(a.rankId), vessel: vesselById.get(a.vesselId) }))
    // Kaptanı gemi hesabı değerlendirmez (kaptan kendini değerlendirmesin; ofis değerlendirir)
    .filter((c) => c.crew && !(scope && c.assignment.rankId === "r-mstr"))
    .sort((a, b) => (a.vessel?.name ?? "").localeCompare(b.vessel?.name ?? "") || (a.rank?.sortOrder ?? 0) - (b.rank?.sortOrder ?? 0));

  // Değerlendirme bekleyenler: gemide, bu görev için değerlendirmesi yok ve 30 gün içinde ayrılacak ya da 120 günü geçmiş
  const due = candidates.filter((c) => {
    const a = c.assignment;
    if (a.status !== "onboard" || data.appraisals.some((x) => x.assignmentId === a.id)) return false;
    const leaving = a.plannedSignOffDate && daysUntil(a.plannedSignOffDate) <= 30;
    const long = a.signOnDate && -daysUntil(a.signOnDate) >= 120;
    return leaving || long;
  });

  const masterName = (vid: string) => {
    const m = data.assignments.find((a) => a.vesselId === vid && a.status === "onboard" && a.rankId === "r-mstr");
    const c = m && crewById.get(m.crewId);
    return c ? `Kpt. ${c.firstName} ${c.lastName}` : "";
  };
  const defaultEvaluator = scope ? masterName(scope) || (user?.fullName ?? "") : (user?.fullName ?? "");

  const list = data.appraisals.filter((a) => {
    if (vesselId && a.vesselId !== vesselId) return false;
    if (rec && a.recommendation !== rec) return false;
    if (q) {
      const c = crewById.get(a.crewId);
      if (!c || !`${c.firstName} ${c.lastName}`.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr"))) return false;
    }
    return true;
  });
  const open = data.appraisals.find((a) => a.id === openId);

  return (
    <div>
      <PageHeader
        title={t("nav.appraisals")}
        subtitle={t(scope ? "appraisal.subtitleVessel" : "appraisal.subtitle")}
        actions={
          <Button onClick={() => setFormFor("")}>
            <Plus className="h-4 w-4" />
            {t("appraisal.new")}
          </Button>
        }
      />

      {due.length > 0 && (
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>
              <ClipboardList className="h-4 w-4 text-primary" />
              {t("appraisal.due")}
              <Badge tone="orange">{due.length}</Badge>
            </CardTitle>
          </CardHeader>
          <ul className="divide-y">
            {due.map((c) => (
              <li key={c.assignment.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <div className="text-sm">
                  <p className="font-medium">
                    {c.crew.firstName} {c.crew.lastName}{" "}
                    <span className="text-muted-foreground">
                      • {c.rank?.code} • {c.vessel?.name}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.assignment.plannedSignOffDate && daysUntil(c.assignment.plannedSignOffDate) <= 30
                      ? t("appraisal.dueLeaving", { d: formatDate(c.assignment.plannedSignOffDate, locale) })
                      : t("appraisal.dueLong", { n: -daysUntil(c.assignment.signOnDate!) })}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setFormFor(c.assignment.id)}>
                  {t("appraisal.evaluate")}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} className="w-56" />
        {!scope && (
          <Select value={vesselId} onChange={(e) => setVesselId(e.target.value)} className="w-44">
            <option value="">{t("payroll.allVessels")}</option>
            {data.vessels.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </Select>
        )}
        <Select value={rec} onChange={(e) => setRec(e.target.value as AppraisalRecommendation | "")} className="w-48">
          <option value="">{t("appraisal.allRecs")}</option>
          {(["promote", "re_employ", "not_recommended"] as const).map((r) => (
            <option key={r} value={r}>
              {t(`appraisal.rec.${r}`)}
            </option>
          ))}
        </Select>
      </div>

      <Card className="overflow-x-auto">
        {list.length === 0 ? (
          <CardContent className="text-sm text-muted-foreground">{t("appraisal.empty")}</CardContent>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="px-3 py-2 text-left">{t("appraisal.crew")}</th>
                <th className="px-3 py-2 text-left">{t("payroll.vessel")}</th>
                <th className="px-3 py-2 text-left">{t("appraisal.period")}</th>
                <th className="px-3 py-2 text-left">{t("appraisal.average")}</th>
                <th className="px-3 py-2 text-left">{t("appraisal.recommendation")}</th>
                <th className="px-3 py-2 text-left">{t("appraisal.crewComment")}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const c = crewById.get(a.crewId);
                return (
                  <tr key={a.id} onClick={() => setOpenId(a.id)} className="cursor-pointer border-t hover:bg-muted/40">
                    <td className="px-3 py-2">
                      <p className="font-medium">
                        {c?.firstName} {c?.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {rankById.get(a.rankId)?.code} • {t(`appraisal.reason.${a.reason}`)}
                      </p>
                    </td>
                    <td className="px-3 py-2">{vesselById.get(a.vesselId)?.name}</td>
                    <td className="px-3 py-2 text-xs">
                      {formatDate(a.periodFrom, locale)} – {formatDate(a.periodTo, locale)}
                      <p className="text-muted-foreground">{a.evaluatorName}</p>
                    </td>
                    <td className="px-3 py-2">
                      <OverallScore value={a.overall} />
                    </td>
                    <td className="px-3 py-2">
                      <RecommendationBadge rec={a.recommendation} />
                    </td>
                    <td className="px-3 py-2">
                      {a.crewAck ? <Badge tone="green">{t("appraisal.acked")}</Badge> : <Badge tone="neutral">{t("appraisal.waiting")}</Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <Dialog open={!!open} onClose={() => setOpenId(null)} title={<span className="font-display text-lg font-bold">{t("appraisal.detailTitle")}</span>}>
        {open && (
          <AppraisalDetail
            a={open}
            crew={crewById.get(open.crewId)}
            rank={rankById.get(open.rankId)}
            vessel={vesselById.get(open.vesselId)}
            officeNoteBy={isOffice ? user?.fullName : undefined}
          />
        )}
      </Dialog>
      <Dialog
        open={formFor !== null}
        onClose={() => setFormFor(null)}
        wide
        title={<span className="font-display text-lg font-bold">{t("appraisal.new")}</span>}
      >
        {formFor !== null && (
          <AppraisalForm
            key={formFor}
            candidates={candidates}
            initialAssignmentId={formFor || undefined}
            defaultEvaluator={defaultEvaluator}
            onDone={() => setFormFor(null)}
          />
        )}
      </Dialog>
    </div>
  );
}
