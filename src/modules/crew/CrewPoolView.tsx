"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Card } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewStatus } from "@/domain/types";
import { vesselScope } from "@/modules/scope";

export function CrewPoolView() {
  const { user } = useSession();
  const { t, locale } = useI18n();
  const scope = vesselScope(user);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<CrewStatus | "">("");

  const { data } = useRepoQuery(
    async (r) => {
      const [crew, ranks, assignments, vessels, documents] = await Promise.all([
        r.crew.list({ vesselId: scope }),
        r.reference.listRanks(),
        r.assignments.list(),
        r.vessels.list(),
        r.documents.list(),
      ]);
      return { crew, ranks, assignments, vessels, documents };
    },
    [scope],
  );

  const rows = useMemo(() => {
    if (!data) return [];
    const rankById = new Map(data.ranks.map((r) => [r.id, r]));
    const vesselById = new Map(data.vessels.map((v) => [v.id, v]));
    const q = query.trim().toLocaleLowerCase(locale);
    return data.crew
      .filter((c) => !status || c.status === status)
      .filter((c) => !q || `${c.firstName} ${c.lastName} ${c.crewNo}`.toLocaleLowerCase(locale).includes(q))
      .map((c) => {
        const assignment = data.assignments.find((a) => a.crewId === c.id && (a.status === "onboard" || a.status === "planned"));
        const nearestExpiry = data.documents
          .filter((d) => d.crewId === c.id && d.expiresAt)
          .map((d) => d.expiresAt as string)
          .sort()[0];
        return {
          crew: c,
          rank: rankById.get(c.rankId),
          vessel: assignment ? vesselById.get(assignment.vesselId) : undefined,
          planned: assignment?.status === "planned",
          nearestExpiry: nearestExpiry ?? null,
        };
      })
      .sort((a, b) => (a.rank?.sortOrder ?? 99) - (b.rank?.sortOrder ?? 99));
  }, [data, query, status, locale]);

  if (!data) return <Loading />;

  return (
    <>
      <PageHeader title={t("crew.title")} subtitle={t("crew.subtitle", { n: rows.length })} />

      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("common.search")}
            className="h-9 w-full rounded-md border bg-card pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
        </label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as CrewStatus | "")}
          className="h-9 rounded-md border bg-card px-3 text-sm"
        >
          <option value="">{t("crew.allStatuses")}</option>
          {(["onboard", "on_leave", "available"] as const).map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </select>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t("crew.colName")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colRank")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colStatus")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colVessel")}</th>
              <th className="hidden px-4 py-2.5 font-medium md:table-cell">{t("crew.colCity")}</th>
              <th className="px-4 py-2.5 font-medium">{t("crew.colDocs")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ crew: c, rank, vessel, planned, nearestExpiry }) => (
              <tr key={c.id} className="hover:bg-muted/40">
                <td className="px-4 py-3">
                  <p className="font-medium">
                    {c.firstName} {c.lastName}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">{c.crewNo}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{rank?.code}</p>
                  <p className="text-xs text-muted-foreground">{rank?.name[locale]}</p>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={planned ? "planned" : c.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3">{vessel?.name ?? "—"}</td>
                <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{c.city}</td>
                <td className="px-4 py-3">
                  <ExpiryChip expiresAt={nearestExpiry} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  {t("common.noItems")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
