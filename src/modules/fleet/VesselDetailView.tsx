"use client";

import Link from "next/link";
import { ArrowLeft, BellRing, FileX, Info, UserPlus } from "lucide-react";
import { useState } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import { crewAlerts, daysOnboard } from "@/domain/rules/crew";
import { formatDate, formatMoney } from "@/lib/utils";
import { useSession } from "@/core/auth/session";
import { can } from "@/core/rbac/permissions";
import { CrewDetailDialog } from "./CrewDetailDialog";
import { masterOnboardVesselId } from "./masterAccess";
import { useFleetData } from "./useFleetData";

export function VesselDetailView({ vesselId }: { vesselId: string }) {
  const { t, locale } = useI18n();
  const { data } = useFleetData();
  const { role, user } = useSession();
  const showWage = can(role, "crew.sensitive");
  const showContact = can(role, "crew.contact");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!data) return <Loading />;
  if (role === "master" && masterOnboardVesselId(user, data.assignments) !== vesselId) {
    return <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">{t("fleet.masterNotOnboard")}</p>;
  }
  const vessel = data.vessels.find((v) => v.id === vesselId);
  if (!vessel) return <p className="text-sm text-muted-foreground">{t("fleet.notFound")}</p>;

  const crewById = new Map(data.crew.map((c) => [c.id, c]));
  const rankById = new Map(data.ranks.map((r) => [r.id, r]));
  const onboard = data.assignments
    .filter((a) => a.vesselId === vessel.id && a.status === "onboard")
    .sort((a, b) => (rankById.get(a.rankId)?.sortOrder ?? 99) - (rankById.get(b.rankId)?.sortOrder ?? 99));
  const planned = data.assignments.filter((a) => a.vesselId === vessel.id && a.status === "planned");
  const supt = data.contacts.find((c) => c.id === vessel.superintendentId);

  return (
    <>
      {role !== "master" && (
        <Link href="/office/fleet" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          {t("fleet.back")}
        </Link>
      )}

      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-col sm:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={vessel.imageUrl} alt={vessel.name} className="aspect-[16/9] w-full object-cover sm:w-72" />
          <CardContent className="flex-1 space-y-3">
            <div>
              <h1 className="text-xl font-semibold">{vessel.name}</h1>
              <p className="text-sm text-muted-foreground">{t(`fleet.types.${vessel.type}`)}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">{t("fleet.imo")}</dt>
                <dd className="font-mono">{vessel.imoNo}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("fleet.flag")}</dt>
                <dd>{vessel.flag}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("fleet.dwt")}</dt>
                <dd>{vessel.dwt.toLocaleString(locale === "tr" ? "tr-TR" : "en-GB")}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("fleet.built")}</dt>
                <dd>{vessel.builtYear}</dd>
              </div>
            </dl>
            {supt && (
              <p className="text-xs text-muted-foreground">
                {t("fleet.superintendent")}: <span className="font-medium text-foreground">{supt.name}</span> · {supt.phone}
              </p>
            )}
          </CardContent>
        </div>
      </Card>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">
          {t("fleet.crewOnboard")} ({onboard.length})
        </h2>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5" />
          {t("fleet.dblClickHint")}
        </p>
      </div>

      <Card className="mb-5 overflow-x-auto">
        <table className="w-full select-none text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t("fleet.colRank")}</th>
              <th className="px-4 py-2.5 font-medium">{t("fleet.colName")}</th>
              <th className="px-4 py-2.5 font-medium">{t("fleet.colSignOn")}</th>
              <th className="px-4 py-2.5 font-medium">{t("fleet.colDays")}</th>
              <th className="px-4 py-2.5 font-medium">{t("fleet.colContractEnd")}</th>
              {showWage && <th className="px-4 py-2.5 font-medium">{t("fleet.colWage")}</th>}
              {showContact && <th className="px-4 py-2.5 font-medium">{t("fleet.colPhone")}</th>}
              <th className="px-4 py-2.5 font-medium">{t("fleet.colAlerts")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {onboard.map((a) => {
              const c = crewById.get(a.crewId);
              const alerts = crewAlerts(a.crewId, a, data);
              const contract = data.contracts.find((k) => k.id === a.contractId);
              return (
                <tr
                  key={a.id}
                  tabIndex={0}
                  onDoubleClick={() => setSelectedId(a.id)}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedId(a.id)}
                  className="cursor-pointer hover:bg-muted/40 focus:bg-muted/40 focus:outline-none"
                >
                  <td className="px-4 py-3 font-medium">{rankById.get(a.rankId)?.code}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {c?.firstName} {c?.lastName}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {formatDate(a.signOnDate, locale)}
                    <span className="block text-xs">{a.signOnPort}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium">{t("fleet.daysValue", { n: daysOnboard(a) })}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="mr-2 text-xs text-muted-foreground">{formatDate(a.plannedSignOffDate, locale)}</span>
                    <ExpiryChip expiresAt={a.plannedSignOffDate} />
                  </td>
                  {showWage && (
                    <td className="whitespace-nowrap px-4 py-3 font-medium">{contract ? formatMoney(contract.basicWage, contract.currency, locale) : "—"}</td>
                  )}
                  {showContact && (
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="block">{c?.phone}</span>
                      <span className="block text-xs text-muted-foreground">
                        {t(`fleet.kin.${c?.nextOfKin.relation}`)}: {c?.nextOfKin.phone}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {alerts.openRequests.length > 0 && (
                        <span
                          title={t("fleet.alertOpenRequest")}
                          className="rounded-md bg-amber-100 p-1 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                        >
                          <BellRing className="h-4 w-4" />
                        </span>
                      )}
                      {alerts.expiredDocs.length > 0 && (
                        <span title={t("fleet.alertExpiredDoc")} className="rounded-md bg-red-100 p-1 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                          <FileX className="h-4 w-4" />
                        </span>
                      )}
                      {alerts.relief && (
                        <span
                          title={t("fleet.alertReliefPlanned")}
                          className="rounded-md bg-emerald-100 p-1 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                        >
                          <UserPlus className="h-4 w-4" />
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {planned.length > 0 && (
        <>
          <h2 className="mb-2 text-sm font-semibold">{t("fleet.planned")}</h2>
          <Card>
            <ul className="divide-y">
              {planned.map((a) => {
                const c = crewById.get(a.crewId);
                return (
                  <li key={a.id} className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
                    <UserPlus className="h-4 w-4 text-emerald-600" />
                    <span className="font-medium">{rankById.get(a.rankId)?.code}</span>
                    {c?.firstName} {c?.lastName}
                    <Badge tone="yellow">{formatDate(a.signOnDate, locale)}</Badge>
                    <span className="text-muted-foreground">{a.signOnPort}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      )}

      <CrewDetailDialog assignmentId={selectedId} data={data} onClose={() => setSelectedId(null)} />
    </>
  );
}
