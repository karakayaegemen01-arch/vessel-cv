"use client";

import { Ship, UserPlus } from "lucide-react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { formatDate } from "@/lib/utils";

export function FleetView() {
  const { t, locale } = useI18n();

  const { data } = useRepoQuery(async (r) => {
    const [vessels, crew, ranks, assignments, contacts] = await Promise.all([
      r.vessels.list(),
      r.crew.list(),
      r.reference.listRanks(),
      r.assignments.list(),
      r.reference.listContacts(),
    ]);
    return { vessels, crew, ranks, assignments, contacts };
  }, []);

  if (!data) return <Loading />;

  const crewById = new Map(data.crew.map((c) => [c.id, c]));
  const rankById = new Map(data.ranks.map((r) => [r.id, r]));

  return (
    <>
      <PageHeader title={t("fleet.title")} subtitle={t("fleet.subtitle", { n: data.vessels.length })} />
      <div className="grid gap-4 xl:grid-cols-2">
        {data.vessels.map((v) => {
          const onboard = data.assignments
            .filter((a) => a.vesselId === v.id && a.status === "onboard")
            .sort((a, b) => (rankById.get(a.rankId)?.sortOrder ?? 99) - (rankById.get(b.rankId)?.sortOrder ?? 99));
          const planned = data.assignments.filter((a) => a.vesselId === v.id && a.status === "planned");
          const supt = data.contacts.find((c) => c.id === v.superintendentId);
          return (
            <Card key={v.id}>
              <CardHeader>
                <CardTitle>
                  <Ship className="h-4 w-4 text-primary" />
                  {v.name}
                </CardTitle>
                <Badge tone="blue">{t(`fleet.types.${v.type}`)}</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("fleet.imo")}</dt>
                    <dd className="font-mono">{v.imoNo}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("fleet.flag")}</dt>
                    <dd>{v.flag}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("fleet.dwt")}</dt>
                    <dd>{v.dwt.toLocaleString(locale === "tr" ? "tr-TR" : "en-GB")}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("fleet.built")}</dt>
                    <dd>{v.builtYear}</dd>
                  </div>
                </dl>
                {supt && (
                  <p className="text-xs text-muted-foreground">
                    {t("fleet.superintendent")}: <span className="font-medium text-foreground">{supt.name}</span> · {supt.phone}
                  </p>
                )}

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("fleet.crewOnboard")} ({onboard.length})
                  </p>
                  <ul className="divide-y rounded-md border">
                    {onboard.map((a) => {
                      const c = crewById.get(a.crewId);
                      return (
                        <li key={a.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                          <span className="min-w-0 truncate">
                            <span className="inline-block w-12 font-medium">{rankById.get(a.rankId)?.code}</span>
                            {c?.firstName} {c?.lastName}
                          </span>
                          <span className="flex items-center gap-2">
                            <span className="hidden text-xs text-muted-foreground sm:inline">
                              {t("fleet.signOff")}: {formatDate(a.plannedSignOffDate, locale)}
                            </span>
                            <ExpiryChip expiresAt={a.plannedSignOffDate} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {planned.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("fleet.planned")}</p>
                    {planned.map((a) => {
                      const c = crewById.get(a.crewId);
                      return (
                        <p key={a.id} className="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30">
                          <UserPlus className="h-4 w-4 text-amber-600" />
                          <span className="font-medium">{rankById.get(a.rankId)?.code}</span>
                          {c?.firstName} {c?.lastName} · {formatDate(a.signOnDate, locale)} · {a.signOnPort}
                        </p>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
