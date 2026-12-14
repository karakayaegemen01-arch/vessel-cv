"use client";

import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import {
  crewSailedWith,
  daysOnLeave,
  displayStatus,
  onboardAssignment,
  plannedAssignment,
  serviceBucket,
  serviceMonths,
  type CrewDisplayStatus,
  type ServiceBucket,
} from "@/domain/rules/crew";
import { formatDate } from "@/lib/utils";
import { CrewProfileDialog } from "./CrewProfileDialog";

const selectClass = "h-9 rounded-md border bg-card px-3 text-sm";

export function CrewPoolView() {
  const { user } = useSession();
  const { t, locale } = useI18n();
  const isMaster = user?.role === "master";

  const [query, setQuery] = useState("");
  const [rankId, setRankId] = useState("");
  const [status, setStatus] = useState<CrewDisplayStatus | "">("");
  const [service, setService] = useState<ServiceBucket | "">("");
  const [regular, setRegular] = useState<"" | "yes" | "no">("");
  const [selected, setSelected] = useState<string | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [crew, ranks, assignments, vessels, documents, contracts] = await Promise.all([
      r.crew.list(),
      r.reference.listRanks(),
      r.assignments.list(),
      r.vessels.list(),
      r.documents.list(),
      r.contracts.list(),
    ]);
    return { crew, ranks, assignments, vessels, documents, contracts };
  }, []);

  // Kaptan yalnızca kendisiyle aynı gemide, aynı dönemde çalışmış personeli görür
  const visibleCrew = useMemo(() => {
    if (!data) return [];
    if (!isMaster) return data.crew;
    const ids = crewSailedWith(user?.crewMemberId ?? "", data.assignments);
    return data.crew.filter((c) => ids.has(c.id));
  }, [data, isMaster, user]);

  const rows = useMemo(() => {
    if (!data) return [];
    const rankById = new Map(data.ranks.map((r) => [r.id, r]));
    const vesselById = new Map(data.vessels.map((v) => [v.id, v]));
    const q = query.trim().toLocaleLowerCase(locale);
    return visibleCrew
      .map((c) => {
        const months = serviceMonths(c);
        const nearestExpiry = data.documents
          .filter((d) => d.crewId === c.id && d.expiresAt)
          .map((d) => d.expiresAt as string)
          .sort()[0];
        return {
          crew: c,
          rank: rankById.get(c.rankId),
          status: displayStatus(c, data.assignments),
          onboard: onboardAssignment(c.id, data.assignments),
          planned: plannedAssignment(c.id, data.assignments),
          leaveDays: daysOnLeave(c.id, data.assignments),
          months,
          nearestExpiry: nearestExpiry ?? null,
          vesselName: (id: string) => vesselById.get(id)?.name ?? "",
        };
      })
      .filter((r) => !q || `${r.crew.firstName} ${r.crew.lastName} ${r.crew.crewNo}`.toLocaleLowerCase(locale).includes(q))
      .filter((r) => !rankId || r.crew.rankId === rankId)
      .filter((r) => !status || r.status === status)
      .filter((r) => !service || serviceBucket(r.months) === service)
      .filter((r) => !regular || (regular === "yes") === r.crew.isRegular)
      .sort((a, b) => (a.rank?.sortOrder ?? 99) - (b.rank?.sortOrder ?? 99));
  }, [data, visibleCrew, query, rankId, status, service, regular, locale]);

  if (!data) return <Loading />;

  const hasFilter = query || rankId || status || service || regular;
  const clear = () => {
    setQuery("");
    setRankId("");
    setStatus("");
    setService("");
    setRegular("");
  };
  const formatService = (m: number) =>
    m >= 12 ? t("crew.serviceYM", { y: Math.floor(m / 12), m: m % 12 }) : t("crew.serviceM", { m });

  return (
    <>
      <PageHeader
        title={t("crew.title")}
        subtitle={isMaster ? t("crew.subtitleMaster", { n: visibleCrew.length }) : t("crew.subtitle", { n: visibleCrew.length })}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("common.search")}
            className="h-9 w-full rounded-md border bg-card pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
        </label>
        <select value={rankId} onChange={(e) => setRankId(e.target.value)} className={selectClass}>
          <option value="">{t("crew.allRanks")}</option>
          {data.ranks.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code} · {r.name[locale]}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as CrewDisplayStatus | "")} className={selectClass}>
          <option value="">{t("crew.allStatuses")}</option>
          {(["onboard", "planned", "on_leave", "available"] as const).map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </select>
        <select value={service} onChange={(e) => setService(e.target.value as ServiceBucket | "")} className={selectClass}>
          <option value="">{t("crew.allService")}</option>
          {(["lt1", "1to3", "3to5", "gt5"] as const).map((b) => (
            <option key={b} value={b}>
              {t(`crew.service.${b}`)}
            </option>
          ))}
        </select>
        <select value={regular} onChange={(e) => setRegular(e.target.value as "" | "yes" | "no")} className={selectClass}>
          <option value="">{t("crew.allRegular")}</option>
          <option value="yes">{t("crew.regularOnly")}</option>
          <option value="no">{t("crew.notRegular")}</option>
        </select>
        {hasFilter && (
          <Button variant="ghost" size="md" onClick={clear}>
            <X className="h-4 w-4" />
            {t("crew.clearFilters")}
          </Button>
        )}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t("crew.colName")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colRank")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colStatus")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colVessel")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colService")}</th>
              <th className="hidden px-4 py-2.5 font-medium lg:table-cell">{t("crew.colCity")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colDocs")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr
                key={r.crew.id}
                className="cursor-pointer select-none hover:bg-muted/40"
                onDoubleClick={() => setSelected(r.crew.id)}
                title={t("poolDetail.hint")}
              >
                <td className="px-4 py-3">
                  <p className="flex items-center gap-1.5 whitespace-nowrap font-medium">
                    {r.crew.firstName} {r.crew.lastName}
                    {r.crew.isRegular && <Badge tone="green">{t("crew.regularBadge")}</Badge>}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">{r.crew.crewNo}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{r.rank?.code}</p>
                  <p className="text-xs text-muted-foreground">{r.rank?.name[locale]}</p>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {r.onboard ? (
                    r.vesselName(r.onboard.vesselId)
                  ) : r.planned ? (
                    <span className="text-sm">
                      {t("crew.joining", { vessel: r.vesselName(r.planned.vesselId), date: formatDate(r.planned.signOnDate, locale) })}
                    </span>
                  ) : r.leaveDays !== null ? (
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">{t("crew.onLeaveDays", { n: r.leaveDays })}</span>
                  ) : (
                    <span className="text-muted-foreground">{t("crew.neverSailed")}</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatService(r.months)}</td>
                <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">{r.crew.city}</td>
                <td className="px-4 py-3">
                  <ExpiryChip expiresAt={r.nearestExpiry} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                  {t("common.noItems")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">{t("poolDetail.hint")}</p>
      <CrewProfileDialog crewId={selected} data={data} onClose={() => setSelected(null)} />
    </>
  );
}
