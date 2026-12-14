"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Repeat, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import { daysOnLeave, displayStatus } from "@/domain/rules/crew";
import { type CrewChangeRow, reliefCandidates, upcomingCrewChanges } from "@/domain/rules/crewChange";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { assignRelief } from "@/modules/crew-change/service";
import type { Assignment, CrewMember, Rank, Vessel } from "@/domain/types";
import { cn, daysUntil, formatDate } from "@/lib/utils";

type SortKey = "date" | "rank" | "vessel";

const selectClass = "h-8 rounded-md border bg-card px-2 text-xs";

export function CrewChangeProgram({
  assignments,
  crew,
  ranks,
  vessels,
  canPlan = false,
}: {
  assignments: Assignment[];
  crew: CrewMember[];
  ranks: Rank[];
  vessels: Vessel[];
  /** Ofis: "Belirlenmedi"ye tıklayıp yerine gelecek personeli seçebilir */
  canPlan?: boolean;
}) {
  const { t, locale } = useI18n();
  const [picking, setPicking] = useState<CrewChangeRow | null>(null);
  const [pick, setPick] = useState("");
  const [saving, setSaving] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "date", asc: true });
  const [vesselId, setVesselId] = useState("");
  const [rankId, setRankId] = useState("");

  const crewById = new Map(crew.map((c) => [c.id, c]));
  const rankById = new Map(ranks.map((r) => [r.id, r]));
  const vesselById = new Map(vessels.map((v) => [v.id, v]));
  const name = (id: string | null) => {
    const c = id ? crewById.get(id) : undefined;
    return c ? `${c.firstName} ${c.lastName}` : null;
  };

  const rows = useMemo(() => {
    const base = upcomingCrewChanges(assignments, 15)
      .filter((r) => !vesselId || r.vesselId === vesselId)
      .filter((r) => !rankId || r.rankId === rankId);
    const cmp = {
      date: (a: (typeof base)[0], b: (typeof base)[0]) => a.date.localeCompare(b.date),
      rank: (a: (typeof base)[0], b: (typeof base)[0]) => (rankById.get(a.rankId)?.sortOrder ?? 99) - (rankById.get(b.rankId)?.sortOrder ?? 99),
      vessel: (a: (typeof base)[0], b: (typeof base)[0]) => (vesselById.get(a.vesselId)?.name ?? "").localeCompare(vesselById.get(b.vesselId)?.name ?? ""),
    }[sort.key];
    return [...base].sort((a, b) => (sort.asc ? 1 : -1) * cmp(a, b) || a.date.localeCompare(b.date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments, vesselId, rankId, sort]);

  const SortHeader = ({ k, label }: { k: SortKey; label: string }) => {
    const active = sort.key === k;
    const Icon = !active ? ArrowUpDown : sort.asc ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => setSort((s) => ({ key: k, asc: s.key === k ? !s.asc : true }))}
        className={cn("inline-flex items-center gap-1 font-medium hover:text-foreground", active && "text-foreground")}
      >
        {label}
        <Icon className="h-3 w-3" />
      </button>
    );
  };

  return (
    <Card className="xl:col-span-2">
      <CardHeader className="flex-wrap">
        <div>
          <CardTitle>
            <Repeat className="h-4 w-4 text-indigo-500" />
            {t("dashboard.changeProgram")}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("dashboard.changeProgramHint")}</p>
        </div>
        <div className="flex gap-2">
          {vessels.length > 1 && (
            <select value={vesselId} onChange={(e) => setVesselId(e.target.value)} className={selectClass} aria-label={t("dashboard.colVessel")}>
              <option value="">{t("dashboard.allVessels")}</option>
              {vessels.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          )}
          <select value={rankId} onChange={(e) => setRankId(e.target.value)} className={selectClass} aria-label={t("crew.colRank")}>
            <option value="">{t("crew.allRanks")}</option>
            {ranks.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code}
              </option>
            ))}
          </select>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2">
                <SortHeader k="date" label={t("dashboard.colDate")} />
              </th>
              <th className="px-4 py-2">
                <SortHeader k="vessel" label={t("dashboard.colVessel")} />
              </th>
              <th className="px-4 py-2 font-medium">{t("dashboard.colPort")}</th>
              <th className="px-4 py-2">
                <SortHeader k="rank" label={t("crew.colRank")} />
              </th>
              <th className="px-4 py-2 font-medium">{t("dashboard.colOff")}</th>
              <th className="px-4 py-2 font-medium">{t("dashboard.colOn")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => {
              const d = daysUntil(r.date);
              return (
                <tr key={r.key}>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <span className="font-medium">{formatDate(r.date, locale)}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{d <= 0 ? t("common.today") : t("dashboard.inDays", { n: d })}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{vesselById.get(r.vesselId)?.name}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{r.port ?? "—"}</td>
                  <td className="px-4 py-2.5 font-medium">{rankById.get(r.rankId)?.code}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{name(r.offCrewId) ?? <span className="text-muted-foreground">—</span>}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {name(r.onCrewId) ??
                      (canPlan && r.offAssignmentId ? (
                        <button
                          type="button"
                          title={t("dashboard.pickRelief")}
                          onClick={() => {
                            setPick("");
                            setPicking(r);
                          }}
                          className="group inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 transition-colors hover:bg-primary hover:text-primary-foreground dark:bg-red-950/50 dark:text-red-300"
                        >
                          <span className="group-hover:hidden">{t("dashboard.notDecided")}</span>
                          <span className="hidden items-center gap-1 group-hover:inline-flex">
                            <UserPlus className="h-3 w-3" />
                            {t("dashboard.pickRelief")}
                          </span>
                        </button>
                      ) : (
                        <Badge tone="red">{t("dashboard.notDecided")}</Badge>
                      ))}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  {t("common.noItems")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </CardContent>
      {picking && (
        <Dialog
          open
          onClose={() => setPicking(null)}
          title={
            <p className="font-semibold">
              {t("dashboard.pickReliefTitle", { rank: rankById.get(picking.rankId)?.code ?? "", name: name(picking.offCrewId) ?? "" })}
            </p>
          }
        >
          {(() => {
            const options = reliefCandidates(picking.rankId, crew, assignments, picking.offCrewId ?? undefined);
            return (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {vesselById.get(picking.vesselId)?.name} · {formatDate(picking.date, locale)} · {picking.port ?? "—"}
                </p>
                {options.length === 0 ? (
                  <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                    {t("signOff.noSameRank", { rank: rankById.get(picking.rankId)?.code ?? "" })}
                  </p>
                ) : (
                  <select
                    value={pick}
                    onChange={(e) => setPick(e.target.value)}
                    className="h-9 w-full rounded-md border bg-card px-3 text-sm"
                    aria-label={t("signOff.pickRelief")}
                  >
                    <option value="">{t("signOff.pickRelief")}</option>
                    {options.map((c) => {
                      const leave = daysOnLeave(c.id, assignments);
                      return (
                        <option key={c.id} value={c.id}>
                          {rankById.get(c.rankId)?.code} · {c.firstName} {c.lastName} ·{" "}
                          {leave !== null ? t("crew.onLeaveDays", { n: leave }) : t(`status.${displayStatus(c, assignments)}`)}
                        </option>
                      );
                    })}
                  </select>
                )}
                <p className="text-xs text-muted-foreground">{t("dashboard.pickReliefHint")}</p>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setPicking(null)}>
                    {t("common.cancel")}
                  </Button>
                  <Button
                    disabled={!pick || saving}
                    onClick={async () => {
                      setSaving(true);
                      await assignRelief(picking.offAssignmentId!, pick);
                      setSaving(false);
                      setPicking(null);
                    }}
                  >
                    <UserPlus className="h-4 w-4" />
                    {t("dashboard.assignRelief")}
                  </Button>
                </div>
              </div>
            );
          })()}
        </Dialog>
      )}
    </Card>
  );
}
