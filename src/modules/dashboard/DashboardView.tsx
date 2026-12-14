"use client";

import Link from "next/link";
import { AlertTriangle, CalendarClock, FileWarning, Ship, Users, UserCheck } from "lucide-react";
import type { ReactNode } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { isOnRadar } from "@/domain/rules/expiry";
import { computeManningGaps } from "@/domain/rules/manning";
import { daysUntil, formatDate } from "@/lib/utils";
import { vesselScope } from "@/modules/scope";

function Kpi({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-md ${tone}`}>{icon}</span>
        <div>
          <p className="text-2xl font-semibold leading-none">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardView() {
  const { user } = useSession();
  const { t, locale } = useI18n();
  const scope = vesselScope(user);

  const { data } = useRepoQuery(
    async (r) => {
      const [vessels, crew, ranks, assignments, requirements, contracts, documents] = await Promise.all([
        r.vessels.list(),
        r.crew.list(),
        r.reference.listRanks(),
        r.assignments.list({ vesselId: scope }),
        r.vessels.listSafeManning(scope),
        r.contracts.list({ vesselId: scope }),
        r.documents.list(),
      ]);
      return { vessels, crew, ranks, assignments, requirements, contracts, documents };
    },
    [scope],
  );

  if (!data) return <Loading />;

  const vessels = scope ? data.vessels.filter((v) => v.id === scope) : data.vessels;
  const onboardIds = new Set(data.assignments.filter((a) => a.status === "onboard").map((a) => a.crewId));
  const scopedCrew = scope ? data.crew.filter((c) => onboardIds.has(c.id)) : data.crew;
  const scopedCrewIds = new Set(scopedCrew.map((c) => c.id));

  const crewById = new Map(data.crew.map((c) => [c.id, c]));
  const rankById = new Map(data.ranks.map((r) => [r.id, r]));
  const vesselById = new Map(data.vessels.map((v) => [v.id, v]));
  const crewName = (id: string) => {
    const c = crewById.get(id);
    return c ? `${c.firstName} ${c.lastName}` : id;
  };
  const rankCode = (id: string) => rankById.get(id)?.code ?? "";

  const gaps = computeManningGaps(data.requirements, data.assignments);
  const endingContracts = data.contracts
    .filter((k) => k.status === "active" && daysUntil(k.endDate) <= 60)
    .sort((a, b) => a.endDate.localeCompare(b.endDate));
  const radarDocs = data.documents
    .filter((d) => scopedCrewIds.has(d.crewId) && d.status !== "rejected" && isOnRadar(d.expiresAt))
    .sort((a, b) => (a.expiresAt ?? "").localeCompare(b.expiresAt ?? ""));
  const planned = data.assignments.filter((a) => a.status === "planned");

  return (
    <>
      <PageHeader
        title={t("dashboard.title")}
        subtitle={scope ? t("dashboard.subtitleMaster", { vessel: vessels[0]?.name ?? "" }) : t("dashboard.subtitle")}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Ship className="h-5 w-5" />} label={t("dashboard.kpiVessels")} value={vessels.length} tone="bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300" />
        <Kpi icon={<Users className="h-5 w-5" />} label={t("dashboard.kpiOnboard")} value={onboardIds.size} tone="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300" />
        <Kpi
          icon={<UserCheck className="h-5 w-5" />}
          label={t("dashboard.kpiOnLeave")}
          value={scope ? planned.length : data.crew.filter((c) => c.status === "on_leave" || c.status === "available").length}
          tone="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
        />
        <Kpi icon={<FileWarning className="h-5 w-5" />} label={t("dashboard.kpiExpiring")} value={radarDocs.length} tone="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              {t("dashboard.manningRadar")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {gaps.length === 0 && <p className="text-sm text-muted-foreground">{t("dashboard.manningNone")}</p>}
            {vessels.map((v) => {
              const vesselGaps = gaps.filter((g) => g.vesselId === v.id);
              if (vesselGaps.length === 0) return null;
              return (
                <div key={v.id}>
                  <p className="mb-2 text-sm font-medium">{v.name}</p>
                  <ul className="space-y-1.5">
                    {vesselGaps.map((g) => (
                      <li key={g.rankId} className="flex items-center justify-between rounded-md bg-muted/60 px-3 py-2 text-sm">
                        <span>
                          <span className="font-medium">{rankCode(g.rankId)}</span>{" "}
                          <span className="text-muted-foreground">{rankById.get(g.rankId)?.name[locale]}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="hidden text-xs text-muted-foreground sm:inline">
                            {t("dashboard.requiredActual", { required: g.required, actual: g.actual })}
                          </span>
                          <Badge tone="red">{t("dashboard.missing", { n: g.missing })}</Badge>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {planned.length > 0 && (
              <div className="border-t pt-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("dashboard.plannedJoins")}</p>
                {planned.map((a) => (
                  <p key={a.id} className="text-sm">
                    {crewName(a.crewId)} · {rankCode(a.rankId)} → {vesselById.get(a.vesselId)?.name} ({formatDate(a.signOnDate, locale)})
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <CalendarClock className="h-4 w-4 text-sky-500" />
              {t("dashboard.contractRadar")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {endingContracts.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>
            ) : (
              <ul className="divide-y">
                {endingContracts.map((k) => (
                  <li key={k.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {crewName(k.crewId)} <span className="text-muted-foreground">· {rankCode(k.rankId)}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {vesselById.get(k.vesselId)?.name} · {formatDate(k.endDate, locale)}
                      </p>
                    </div>
                    <ExpiryChip expiresAt={k.endDate} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>
              <FileWarning className="h-4 w-4 text-amber-500" />
              {t("dashboard.certRadar")}
            </CardTitle>
            <Link href="/office/crew" className="text-xs font-medium text-primary hover:underline">
              {t("nav.crew")}
            </Link>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("crew.colName")}</th>
                  <th className="px-4 py-2 font-medium">{t("crew.colRank")}</th>
                  <th className="px-4 py-2 font-medium">{t("dashboard.colDocument")}</th>
                  <th className="px-4 py-2 font-medium">{t("dashboard.colDocNo")}</th>
                  <th className="px-4 py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {radarDocs.map((d) => (
                  <tr key={d.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium">{crewName(d.crewId)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{rankCode(crewById.get(d.crewId)?.rankId ?? "")}</td>
                    <td className="px-4 py-2.5">{d.title}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{d.documentNo}</td>
                    <td className="px-4 py-2.5 text-right">
                      <ExpiryChip expiresAt={d.expiresAt} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
