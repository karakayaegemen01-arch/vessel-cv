"use client";

import Link from "next/link";
import { AlertTriangle, CalendarClock, FileWarning, Send, Ship, Users, UserCheck } from "lucide-react";
import type { ReactNode } from "react";
import { SeaScene } from "@/components/brand/SeaScene";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { can } from "@/core/rbac/permissions";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { reliefNeeded } from "@/domain/rules/crew";
import { isOnRadar } from "@/domain/rules/expiry";
import { daysUntil, formatDate, formatDateTime } from "@/lib/utils";
import { vesselScope } from "@/modules/scope";
import { CrewChangeProgram } from "./CrewChangeProgram";
import { DashboardGrid, type DashboardWidget } from "./DashboardGrid";

/** Filo özeti: koyu bant, ufuk sahnesi ve büyük ince rakamlar */
function FleetHero({ items }: { items: { label: string; value: number; warn?: boolean }[] }) {
  return (
    <div className="relative overflow-hidden rounded-sm bg-ink text-ink-foreground">
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[36%] md:block">
        <SeaScene />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-transparent to-transparent" />
      </div>
      <div className="relative grid grid-cols-2 md:w-[64%] md:grid-cols-4">
        {items.map((it, i) => (
          <div
            key={i}
            className={`px-5 py-5 ${i % 2 ? "border-l border-white/10" : ""} ${i >= 2 ? "border-t border-white/10 md:border-t-0" : ""} ${i === 2 ? "md:border-l" : ""}`}
          >
            <p className={`font-display text-5xl font-light leading-none tabular-nums ${it.warn && it.value > 0 ? "text-primary" : ""}`}>{it.value}</p>
            <p className="mt-2 text-sm text-ink-muted">{it.label}</p>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />
    </div>
  );
}

export function DashboardView() {
  const { user, role } = useSession();
  const { t, locale } = useI18n();
  const scope = vesselScope(user);

  const { data } = useRepoQuery(
    async (r) => {
      const [vessels, crew, ranks, assignments, contracts, documents, requests] = await Promise.all([
        r.vessels.list(),
        r.crew.list(),
        r.reference.listRanks(),
        r.assignments.list({ vesselId: scope }),
        r.contracts.list({ vesselId: scope }),
        r.documents.list(),
        r.requests.list({ status: "open" }),
      ]);
      return { vessels, crew, ranks, assignments, contracts, documents, requests };
    },
    [scope],
  );

  if (!data) return <Loading />;

  const vessels = scope ? data.vessels.filter((v) => v.id === scope) : data.vessels;
  const onboard = data.assignments.filter((a) => a.status === "onboard");
  const planned = data.assignments.filter((a) => a.status === "planned");

  const crewById = new Map(data.crew.map((c) => [c.id, c]));
  const rankById = new Map(data.ranks.map((r) => [r.id, r]));
  const vesselById = new Map(data.vessels.map((v) => [v.id, v]));
  const crewName = (id: string) => {
    const c = crewById.get(id);
    return c ? `${c.firstName} ${c.lastName}` : id;
  };
  const rankCode = (id: string) => rankById.get(id)?.code ?? "";

  // Kaptanlardan gelen açık ayrılış/değişim talepleri (ofis mutlaka görür)
  const masterRequests = data.requests.filter((r) => r.type === "master_change");

  // 1) Kontrat bitimine ≤15 gün kalmış ve yerine kimse planlanmamış personel
  const gaps = reliefNeeded(data.assignments, 15);

  // 2) Kontrat bitişi 60 gün
  const endingContracts = data.contracts.filter((k) => k.status === "active" && daysUntil(k.endDate) <= 60).sort((a, b) => a.endDate.localeCompare(b.endDate));

  // 3) Sertifika radarı: yalnızca gemideki ve katılım bekleyen personel
  const radarAssignments = [...onboard, ...planned];
  const assignmentByCrew = new Map(radarAssignments.map((a) => [a.crewId, a]));
  const radarDocs = data.documents
    .filter((d) => assignmentByCrew.has(d.crewId) && d.status !== "rejected" && isOnRadar(d.expiresAt))
    .sort((a, b) => (a.expiresAt ?? "").localeCompare(b.expiresAt ?? ""));

  const widgets: DashboardWidget[] = [
    {
      id: "kpis",
      title: t("dashLayout.w.kpis"),
      wide: true,
      node: (
        <FleetHero
          items={[
            { label: t("dashboard.kpiVessels"), value: vessels.length },
            { label: t("dashboard.kpiOnboard"), value: onboard.length },
            {
              label: scope ? t("dashboard.plannedJoins") : t("dashboard.kpiOnLeave"),
              value: scope ? planned.length : data.crew.filter((c) => c.status === "on_leave" || c.status === "available").length,
            },
            { label: t("dashboard.kpiExpiring"), value: radarDocs.length, warn: true },
          ]}
        />
      ),
    },
    {
      id: "crewChange",
      title: t("dashLayout.w.crewChange"),
      wide: true,
      node: <CrewChangeProgram assignments={data.assignments} crew={data.crew} ranks={data.ranks} vessels={vessels} canPlan={can(role, "crewchange.plan")} />,
    },
    ...(!scope
      ? [
          {
            id: "masterRequests",
            title: t("dashLayout.w.masterRequests"),
            width: "third" as const,
            node: (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>
                      <Send className="h-4 w-4 text-amber-500" />
                      {t("dashboard.masterRequests")}
                      {masterRequests.length > 0 && (
                        <span className="rounded-sm bg-amber-500 px-2 py-0.5 text-xs font-semibold text-white">{masterRequests.length}</span>
                      )}
                    </CardTitle>
                    <p className="mt-0.5 text-xs text-muted-foreground">{t("dashboard.masterRequestsHint")}</p>
                  </div>
                </CardHeader>
                <CardContent>
                  {masterRequests.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("dashboard.masterRequestsNone")}</p>
                  ) : (
                    <ul className="divide-y">
                      {masterRequests.map((r) => {
                        const a = data.assignments.find((x) => x.crewId === r.crewId && x.status === "onboard");
                        return (
                          <li key={r.id}>
                            <Link
                              href={a ? `/office/fleet/${a.vesselId}` : "/office/fleet"}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-md px-2 py-2.5 text-sm hover:bg-muted/50"
                            >
                              <div className="min-w-0">
                                <p className="font-medium">
                                  {crewName(r.crewId)}{" "}
                                  <span className="text-muted-foreground">· {rankCode(a?.rankId ?? crewById.get(r.crewId)?.rankId ?? "")}</span>
                                  {a && <span className="text-muted-foreground"> · {vesselById.get(a.vesselId)?.name}</span>}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {r.masterReason && t(`masterRequest.reasons.${r.masterReason}`)}
                                  {r.note && ` · ${r.note}`}
                                </p>
                              </div>
                              <div className="text-right text-xs text-muted-foreground">
                                <p>
                                  {t("fleet.detail.requestedDate")}: <span className="font-medium text-foreground">{formatDate(r.requestedDate, locale)}</span>
                                </p>
                                <p>{formatDateTime(r.createdAt, locale)}</p>
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>
            ),
          },
        ]
      : []),
    {
      id: "relief",
      title: t("dashLayout.w.relief"),
      width: scope ? "half" : "third",
      node: (
        <Card>
          <CardHeader className="flex-col items-start gap-0.5">
            <CardTitle>
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              {t("dashboard.manningRadar")}
            </CardTitle>
            <p className="text-xs text-muted-foreground">{t("dashboard.manningHint")}</p>
          </CardHeader>
          <CardContent>
            {gaps.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("dashboard.manningNone")}</p>
            ) : (
              <ul className="divide-y">
                {gaps.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {crewName(a.crewId)} <span className="text-muted-foreground">· {rankCode(a.rankId)}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {vesselById.get(a.vesselId)?.name} · {formatDate(a.plannedSignOffDate, locale)}
                      </p>
                    </div>
                    <ExpiryChip expiresAt={a.plannedSignOffDate} />
                  </li>
                ))}
              </ul>
            )}
            {planned.length > 0 && (
              <div className="mt-3 border-t pt-3">
                <p className="mb-2 text-sm font-semibold text-muted-foreground">{t("dashboard.plannedJoins")}</p>
                {planned.map((a) => (
                  <p key={a.id} className="text-sm">
                    {crewName(a.crewId)} · {rankCode(a.rankId)} → {vesselById.get(a.vesselId)?.name} ({formatDate(a.signOnDate, locale)})
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ),
    },
    {
      id: "contracts",
      title: t("dashLayout.w.contracts"),
      width: scope ? "half" : "third",
      node: (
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
      ),
    },
    {
      id: "certs",
      title: t("dashLayout.w.certs"),
      wide: true,
      node: (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>
                <FileWarning className="h-4 w-4 text-amber-500" />
                {t("dashboard.certRadar")}
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">{t("dashboard.certHint")}</p>
            </div>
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
                  <th className="px-4 py-2 font-medium">{t("dashboard.colVessel")}</th>
                  <th className="px-4 py-2 font-medium">{t("dashboard.colStatus")}</th>
                  <th className="px-4 py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {radarDocs.map((d) => {
                  const a = assignmentByCrew.get(d.crewId);
                  return (
                    <tr key={d.id}>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium">{crewName(d.crewId)}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{rankCode(a?.rankId ?? crewById.get(d.crewId)?.rankId ?? "")}</td>
                      <td className="px-4 py-2.5">{d.title}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{a ? vesselById.get(a.vesselId)?.name : "—"}</td>
                      <td className="px-4 py-2.5">{a && <StatusBadge status={a.status === "planned" ? "planned" : "onboard"} />}</td>
                      <td className="px-4 py-2.5 text-right">
                        <ExpiryChip expiresAt={d.expiresAt} />
                      </td>
                    </tr>
                  );
                })}
                {radarDocs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      {t("common.noItems")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ),
    },
  ];

  return (
    <>
      <PageHeader title={t("dashboard.title")} subtitle={scope ? t("dashboard.subtitleMaster", { vessel: vessels[0]?.name ?? "" }) : t("dashboard.subtitle")} />
      <DashboardGrid storageKey={`vessel-cv:dash:${user?.id ?? "anon"}`} widgets={widgets} />
    </>
  );
}
