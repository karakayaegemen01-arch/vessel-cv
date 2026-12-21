"use client";

import { CalendarClock, FileDown, FileWarning, FolderUser, ListOrdered, Waves } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { crewSailedOn } from "@/domain/rules/crew";
import { vesselScope } from "@/modules/scope";
import { crewChangePdf, crewListPdf, expiringDocsPdf, personnelFilePdf, seaServicePdf } from "./pdf";

function ReportCard({
  icon,
  title,
  body,
  children,
  onRun,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  children?: ReactNode;
  onRun: () => Promise<void>;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <Card className="flex flex-col">
      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-ink text-primary">{icon}</span>
          <div>
            <h3 className="font-display text-base font-bold">{title}</h3>
            <p className="text-sm text-muted-foreground">{body}</p>
          </div>
        </div>
        <div className="flex-1 space-y-2">{children}</div>
        <Button
          disabled={disabled || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onRun();
            } finally {
              setBusy(false);
            }
          }}
        >
          <FileDown className="h-4 w-4" />
          {busy ? t("reports.preparing") : t("reports.download")}
        </Button>
      </CardContent>
    </Card>
  );
}

export function ReportsView() {
  const { t } = useI18n();
  const { user } = useSession();
  const scope = vesselScope(user);
  const [vesselId, setVesselId] = useState(scope ?? "");
  const [crewA, setCrewA] = useState("");
  const [crewB, setCrewB] = useState("");
  const [docDays, setDocDays] = useState(90);
  const [docVessel, setDocVessel] = useState(scope ?? "");
  const [ccDays, setCcDays] = useState(30);

  const { data } = useRepoQuery(async (r) => {
    const [vessels, crew, ranks, assignments, documents, records, contracts, appraisals] = await Promise.all([
      r.vessels.list(),
      r.crew.list(),
      r.reference.listRanks(),
      r.assignments.list(),
      r.documents.list(),
      r.crew.listSeaService(),
      r.contracts.list(),
      r.appraisals.list(),
    ]);
    return { vessels, crew, ranks, assignments, documents, records, contracts, appraisals };
  }, []);
  if (!data) return <Loading />;

  const vessels = scope ? data.vessels.filter((v) => v.id === scope) : data.vessels;
  const allowed = scope ? crewSailedOn(scope, data.assignments) : null;
  const people = data.crew.filter((c) => !allowed || allowed.has(c.id)).sort((a, b) => a.firstName.localeCompare(b.firstName, "tr"));
  const assignments = scope ? data.assignments.filter((a) => a.vesselId === scope || allowed?.has(a.crewId)) : data.assignments;

  const vesselSelect = (value: string, set: (v: string) => void, allowAll: boolean) => (
    <Field label={t("reports.vessel")}>
      <Select value={value} onChange={(e) => set(e.target.value)} disabled={!!scope}>
        {allowAll ? <option value="">{t("payroll.allVessels")}</option> : <option value="">{t("common.select")}</option>}
        {vessels.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </Select>
    </Field>
  );
  const crewSelect = (value: string, set: (v: string) => void) => (
    <Field label={t("reports.crew")}>
      <Select value={value} onChange={(e) => set(e.target.value)}>
        <option value="">{t("common.select")}</option>
        {people.map((c) => (
          <option key={c.id} value={c.id}>
            {c.firstName} {c.lastName} ({data.ranks.find((r) => r.id === c.rankId)?.code})
          </option>
        ))}
      </Select>
    </Field>
  );

  return (
    <div>
      <PageHeader title={t("nav.reports")} subtitle={t("reports.subtitle")} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ReportCard
          icon={<ListOrdered className="h-5 w-5" />}
          title={t("reports.crewList")}
          body={t("reports.crewListBody")}
          disabled={!vesselId}
          onRun={() => {
            const v = data.vessels.find((x) => x.id === vesselId)!;
            return crewListPdf(
              v,
              data.assignments.filter((a) => a.vesselId === vesselId && a.status === "onboard"),
              data.crew,
              data.ranks,
              data.documents,
            );
          }}
        >
          {vesselSelect(vesselId, setVesselId, false)}
        </ReportCard>

        <ReportCard
          icon={<Waves className="h-5 w-5" />}
          title={t("reports.seaService")}
          body={t("reports.seaServiceBody")}
          disabled={!crewA}
          onRun={() => seaServicePdf(data.crew.find((c) => c.id === crewA)!, data.ranks, data.assignments, data.records, data.vessels)}
        >
          {crewSelect(crewA, setCrewA)}
        </ReportCard>

        <ReportCard
          icon={<FolderUser className="h-5 w-5" />}
          title={t("reports.personnelFile")}
          body={t("reports.personnelFileBody")}
          disabled={!crewB}
          onRun={() =>
            personnelFilePdf(data.crew.find((c) => c.id === crewB)!, {
              ranks: data.ranks,
              assignments: data.assignments,
              records: data.records,
              vessels: data.vessels,
              documents: data.documents,
              contracts: data.contracts,
              appraisals: data.appraisals,
            })
          }
        >
          {crewSelect(crewB, setCrewB)}
        </ReportCard>

        <ReportCard
          icon={<FileWarning className="h-5 w-5" />}
          title={t("reports.expiring")}
          body={t("reports.expiringBody")}
          onRun={() =>
            expiringDocsPdf(docDays, {
              documents: data.documents,
              crew: data.crew,
              ranks: data.ranks,
              vessels: data.vessels,
              assignments,
              vesselId: docVessel || undefined,
            })
          }
        >
          {vesselSelect(docVessel, setDocVessel, true)}
          <Field label={t("reports.within")}>
            <Select value={docDays} onChange={(e) => setDocDays(Number(e.target.value))}>
              {[30, 60, 90, 180].map((n) => (
                <option key={n} value={n}>
                  {t("reports.days", { n })}
                </option>
              ))}
            </Select>
          </Field>
        </ReportCard>

        <ReportCard
          icon={<CalendarClock className="h-5 w-5" />}
          title={t("reports.crewChange")}
          body={t("reports.crewChangeBody")}
          onRun={() => crewChangePdf(ccDays, { assignments, crew: data.crew, ranks: data.ranks, vessels: data.vessels, vesselId: scope })}
        >
          <Field label={t("reports.within")}>
            <Select value={ccDays} onChange={(e) => setCcDays(Number(e.target.value))}>
              {[15, 30, 60, 90].map((n) => (
                <option key={n} value={n}>
                  {t("reports.days", { n })}
                </option>
              ))}
            </Select>
          </Field>
        </ReportCard>
      </div>
    </div>
  );
}
