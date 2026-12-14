"use client";

import { FilePlus2, LogIn } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Assignment, Contract } from "@/domain/types";
import { formatDate, formatMoney, todayIso } from "@/lib/utils";
import { ContractFileButton } from "./ContractFileButton";
import { ContractForm } from "./ContractForm";
import { confirmSignOn } from "./service";

type StatusFilter = "" | Contract["status"];

export function ContractsView() {
  const { t, locale } = useI18n();
  const [status, setStatus] = useState<StatusFilter>("");
  const [vesselId, setVesselId] = useState("");
  const [creating, setCreating] = useState<{ existing?: Assignment } | null>(null);
  const [signOn, setSignOn] = useState<Assignment | null>(null);
  const [signOnDate, setSignOnDate] = useState(todayIso());

  const { data } = useRepoQuery(async (r) => {
    const [crew, ranks, vessels, assignments, contracts, documents] = await Promise.all([
      r.crew.list(),
      r.reference.listRanks(),
      r.vessels.list(),
      r.assignments.list(),
      r.contracts.list(),
      r.documents.list(),
    ]);
    return { crew, ranks, vessels, assignments, contracts, documents };
  }, []);
  if (!data) return <Loading />;

  const name = (id: string) => {
    const c = data.crew.find((x) => x.id === id);
    return c ? `${c.firstName} ${c.lastName}` : "—";
  };
  const vesselName = (id: string) => data.vessels.find((v) => v.id === id)?.name ?? "—";
  const rankCode = (id: string) => data.ranks.find((r) => r.id === id)?.code ?? "";

  const pending = data.assignments.filter((a) => a.status === "planned" && !a.contractId);
  const rows = data.contracts
    .filter((k) => (!status || k.status === status) && (!vesselId || k.vesselId === vesselId))
    .sort((a, b) => {
      const order = { draft: 0, active: 1, ended: 2 } as const;
      return order[a.status] - order[b.status] || a.endDate.localeCompare(b.endDate);
    });
  const counts = {
    draft: data.contracts.filter((k) => k.status === "draft").length,
    active: data.contracts.filter((k) => k.status === "active").length,
    ended: data.contracts.filter((k) => k.status === "ended").length,
  };

  return (
    <>
      <PageHeader
        title={t("contracts.title")}
        subtitle={t("contracts.subtitle", { a: counts.active, d: counts.draft })}
        actions={
          <Button onClick={() => setCreating({})}>
            <FilePlus2 className="h-4 w-4" />
            {t("contracts.new")}
          </Button>
        }
      />

      {pending.length > 0 && (
        <Card className="mb-4 border-amber-300 dark:border-amber-900">
          <CardHeader>
            <CardTitle>{t("contracts.pendingTitle")}</CardTitle>
            <Badge tone="yellow">{pending.length}</Badge>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {pending.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {rankCode(a.rankId)} · {name(a.crewId)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {vesselName(a.vesselId)} · {formatDate(a.signOnDate, locale)} · {a.signOnPort}
                  </p>
                </div>
                <Button size="sm" onClick={() => setCreating({ existing: a })}>
                  <FilePlus2 className="h-3.5 w-3.5" />
                  {t("contracts.createForThis")}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        {(["", "draft", "active", "ended"] as const).map((s) => (
          <Button key={s || "all"} size="sm" variant={status === s ? "default" : "outline"} onClick={() => setStatus(s)}>
            {s ? `${t(`contracts.statuses.${s}`)} (${counts[s]})` : t("contracts.all")}
          </Button>
        ))}
        <Select className="h-8 w-auto" value={vesselId} onChange={(e) => setVesselId(e.target.value)}>
          <option value="">{t("contracts.allVessels")}</option>
          {data.vessels.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </Select>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t("contracts.crew")}</th>
              <th className="px-4 py-2.5 font-medium">{t("profile.vessel")}</th>
              <th className="px-4 py-2.5 font-medium">{t("contracts.period")}</th>
              <th className="px-4 py-2.5 font-medium">{t("contracts.wage")}</th>
              <th className="px-4 py-2.5 font-medium">{t("contracts.status")}</th>
              <th className="px-4 py-2.5 font-medium">{t("contracts.file")}</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((k) => {
              const a = data.assignments.find((x) => x.contractId === k.id);
              return (
                <tr key={k.id}>
                  <td className="px-4 py-2.5">
                    <Link href={`/office/crew/${k.crewId}`} className="whitespace-nowrap font-medium hover:underline">
                      {name(k.crewId)}
                    </Link>
                    <p className="text-xs text-muted-foreground">{rankCode(k.rankId)}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{vesselName(k.vesselId)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {formatDate(k.startDate, locale)} – {formatDate(k.endDate, locale)}
                    <span className="block text-xs text-muted-foreground">{t("contracts.months", { n: k.durationMonths })}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{formatMoney(k.basicWage, k.currency, locale)}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge tone={k.status === "active" ? "green" : k.status === "draft" ? "yellow" : "neutral"}>{t(`contracts.statuses.${k.status}`)}</Badge>
                      {k.status === "active" && <ExpiryChip expiresAt={k.endDate} />}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <ContractFileButton contract={k} />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {k.status === "draft" && a?.status === "planned" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSignOn(a);
                          setSignOnDate(a.signOnDate && a.signOnDate <= todayIso() ? a.signOnDate : todayIso());
                        }}
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        {t("contracts.signOn")}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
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

      {creating && (
        <Dialog open onClose={() => setCreating(null)} title={<p className="font-semibold">{creating.existing ? t("contracts.createForThis") : t("contracts.new")}</p>}>
          <ContractForm data={data} existing={creating.existing} onCancel={() => setCreating(null)} onDone={() => setCreating(null)} />
        </Dialog>
      )}

      {signOn && (
        <Dialog open onClose={() => setSignOn(null)} title={<p className="font-semibold">{t("contracts.signOn")}</p>}>
          <p className="text-sm">
            {t("contracts.signOnConfirm", { name: name(signOn.crewId), vessel: vesselName(signOn.vesselId) })}
          </p>
          {signOn.relievesAssignmentId && (
            <p className="mt-2 text-sm text-muted-foreground">
              {t("contracts.signOnRelief", {
                name: name(data.assignments.find((x) => x.id === signOn.relievesAssignmentId)?.crewId ?? ""),
              })}
            </p>
          )}
          <Field label={t("contracts.signOnDate")} className="mt-4 max-w-xs">
            <Input type="date" max={todayIso()} value={signOnDate} onChange={(e) => setSignOnDate(e.target.value)} />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSignOn(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={async () => {
                await confirmSignOn(signOn.id, signOnDate);
                setSignOn(null);
              }}
            >
              <LogIn className="h-4 w-4" />
              {t("contracts.signOn")}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
