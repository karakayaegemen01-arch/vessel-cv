"use client";

import { CalendarPlus, FileDown, FilePlus2, LogIn, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { can } from "@/core/rbac/permissions";
import type { Assignment, Contract } from "@/domain/types";
import { formatDate, formatMoney, todayIso } from "@/lib/utils";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { masterOnboardVesselId } from "@/modules/fleet/masterAccess";
import { ContractForm } from "./ContractForm";
import { openContractPdf } from "./pdf";
import { suggestBaseWage } from "./wage";
import { WageFields } from "./WageFields";
import { addMonths, confirmSignOn, createExtension, signingStatus, uploadCrewSigned, uploadOfficeSigned } from "./service";
import { SigningCell } from "./SigningCell";

type StatusFilter = "" | Contract["status"] | "at_vessel";

export function ContractsView() {
  const { t, locale } = useI18n();
  const { role, user } = useSession();
  const canManage = can(role, "contracts.manage");
  const canSign = can(role, "contracts.sign");
  const [status, setStatus] = useState<StatusFilter>("");
  const [vesselId, setVesselId] = useState("");
  const [creating, setCreating] = useState<{ existing?: Assignment } | null>(null);
  const [signOn, setSignOn] = useState<Assignment | null>(null);
  const [signOnDate, setSignOnDate] = useState(todayIso());
  const [extending, setExtending] = useState<Contract | null>(null);
  const [ext, setExt] = useState({ months: 2, wage: 0, base: 0, currency: "USD" as Contract["currency"] });
  const [busy, setBusy] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingUpload = useRef<{ contract: Contract; side: "office" | "crew" } | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [crew, ranks, vessels, assignments, contracts, documents] = await Promise.all([
      r.crew.list(),
      r.reference.listRanks(),
      r.vessels.list({ includeArchived: true }),
      r.assignments.list(),
      r.contracts.list(),
      r.documents.list(),
    ]);
    return { crew, ranks, vessels, assignments, contracts, documents };
  }, []);
  if (!data) return <Loading />;

  // Kaptan yalnızca bulunduğu geminin kontratlarını görür
  const masterVessel = role === "master" ? masterOnboardVesselId(user, data.assignments) : null;
  if (role === "master" && !masterVessel) return <p className="text-sm text-muted-foreground">{t("fleet.masterNotOnboard")}</p>;

  const name = (id: string) => {
    const c = data.crew.find((x) => x.id === id);
    return c ? `${c.firstName} ${c.lastName}` : "—";
  };
  const vesselName = (id: string) => data.vessels.find((v) => v.id === id)?.name ?? "—";
  const rankCode = (id: string) => data.ranks.find((r) => r.id === id)?.code ?? "";

  const scoped = data.contracts.filter((k) => !masterVessel || k.vesselId === masterVessel);
  const pending = canManage ? data.assignments.filter((a) => a.status === "planned" && !a.contractId) : [];
  const rows = scoped
    .filter((k) => (status === "at_vessel" ? signingStatus(k) === "at_vessel" : !status || k.status === status) && (!vesselId || k.vesselId === vesselId))
    .sort((a, b) => {
      const order = { draft: 0, active: 1, ended: 2 } as const;
      return order[a.status] - order[b.status] || a.endDate.localeCompare(b.endDate);
    });
  const counts = {
    draft: scoped.filter((k) => k.status === "draft").length,
    active: scoped.filter((k) => k.status === "active").length,
    ended: scoped.filter((k) => k.status === "ended").length,
    at_vessel: scoped.filter((k) => signingStatus(k) === "at_vessel").length,
  };

  async function pdf(k: Contract) {
    const crew = data!.crew.find((c) => c.id === k.crewId);
    if (!crew) return;
    setBusy(`pdf-${k.id}`);
    await openContractPdf({
      contract: k,
      crew,
      rank: data!.ranks.find((r) => r.id === k.rankId),
      vessel: data!.vessels.find((v) => v.id === k.vesselId),
      documents: data!.documents.filter((d) => d.crewId === k.crewId),
      assignment:
        data!.assignments.find((a) => a.contractId === k.id) ??
        data!.assignments.find((a) => a.crewId === k.crewId && a.vesselId === k.vesselId && a.status !== "completed"),
      original: k.extendsContractId ? data!.contracts.find((x) => x.id === k.extendsContractId) : undefined,
    });
    setBusy(null);
  }

  function askUpload(contract: Contract, side: "office" | "crew") {
    pendingUpload.current = { contract, side };
    fileInput.current?.click();
  }

  async function onFile(file?: File) {
    const p = pendingUpload.current;
    if (!file || !p) return;
    setBusy(`up-${p.contract.id}`);
    const att = await readAttachedFile(file);
    if (p.side === "office") await uploadOfficeSigned(p.contract, att, user?.fullName ?? "");
    else await uploadCrewSigned(p.contract, att, user?.fullName ?? "");
    pendingUpload.current = null;
    if (fileInput.current) fileInput.current.value = "";
    setBusy(null);
  }

  return (
    <>
      <PageHeader
        title={t("contracts.title")}
        subtitle={masterVessel ? vesselName(masterVessel) : t("contracts.subtitle", { a: counts.active, d: counts.draft })}
        actions={
          canManage && (
            <Button onClick={() => setCreating({})}>
              <FilePlus2 className="h-4 w-4" />
              {t("contracts.new")}
            </Button>
          )
        }
      />

      {!canManage && <div className="mb-4 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">{t("signing.flowMaster")}</div>}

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
        {(["", "at_vessel", "draft", "active", "ended"] as const).map((s) => (
          <Button key={s || "all"} size="sm" variant={status === s ? "default" : "outline"} onClick={() => setStatus(s)}>
            {s === "at_vessel" ? `${t("signing.atVessel")} (${counts.at_vessel})` : s ? `${t(`contracts.statuses.${s}`)} (${counts[s]})` : t("contracts.all")}
          </Button>
        ))}
        {!masterVessel && (
          <Select className="h-8 w-auto" value={vesselId} onChange={(e) => setVesselId(e.target.value)}>
            <option value="">{t("contracts.allVessels")}</option>
            {data.vessels.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </Select>
        )}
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
              <th className="px-4 py-2.5 font-medium">{t("signing.title")}</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((k) => {
              const a = data.assignments.find((x) => x.contractId === k.id);
              const st = signingStatus(k);
              // "Uzat" yalnızca bitmiş veya bitimine 60 gün ya da daha az kalmış kontratlarda görünür
              const endingSoon = (new Date(k.endDate).getTime() - Date.now()) / 86_400_000 <= 60;
              const extendable =
                canManage &&
                endingSoon &&
                !k.extendedByContractId &&
                !k.extendsContractId &&
                (k.status === "active" || (k.status === "ended" && a?.status === "onboard"));
              const extendableExt = canManage && endingSoon && !k.extendedByContractId && k.extendsContractId && k.status === "active";
              return (
                <tr key={k.id} className="align-top">
                  <td className="px-4 py-2.5">
                    {canManage ? (
                      <Link href={`/office/crew/${k.crewId}`} className="whitespace-nowrap font-medium hover:underline">
                        {name(k.crewId)}
                      </Link>
                    ) : (
                      <span className="whitespace-nowrap font-medium">{name(k.crewId)}</span>
                    )}
                    <p className="text-xs text-muted-foreground">{rankCode(k.rankId)}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{vesselName(k.vesselId)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {formatDate(k.startDate, locale)} – {formatDate(k.endDate, locale)}
                    <span className="block text-xs text-muted-foreground">
                      {t("contracts.months", { n: k.durationMonths })}
                      {k.extendsContractId && <span className="ml-1 font-medium text-primary">· {t("signing.extension")}</span>}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{formatMoney(k.basicWage, k.currency, locale)}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-col items-start gap-1">
                      <Badge tone={k.status === "active" ? "green" : k.status === "draft" ? "yellow" : "neutral"}>
                        {k.extendsContractId && k.status === "draft" ? t("signing.extensionPending") : t(`contracts.statuses.${k.status}`)}
                      </Badge>
                      {k.status === "active" && <ExpiryChip expiresAt={k.endDate} />}
                      {k.extendedByContractId && <span className="text-xs text-muted-foreground">{t("signing.extended")}</span>}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <SigningCell contract={k} />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-col items-end gap-1">
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={busy === `pdf-${k.id}`} onClick={() => pdf(k)}>
                        <FileDown className="h-3.5 w-3.5" />
                        {busy === `pdf-${k.id}` ? t("common.loading") : t("signing.pdf")}
                      </Button>
                      {canManage && st === "preparing" && (
                        <Button size="sm" className="h-7 px-2 text-xs" disabled={busy === `up-${k.id}`} onClick={() => askUpload(k, "office")}>
                          <Upload className="h-3.5 w-3.5" />
                          {t("signing.uploadOffice")}
                        </Button>
                      )}
                      {canSign && st === "at_vessel" && (
                        <Button size="sm" className="h-7 px-2 text-xs" disabled={busy === `up-${k.id}`} onClick={() => askUpload(k, "crew")}>
                          <Upload className="h-3.5 w-3.5" />
                          {t("signing.uploadCrew")}
                        </Button>
                      )}
                      {canManage && k.status === "draft" && !k.extendsContractId && a?.status === "planned" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setSignOn(a);
                            setSignOnDate(a.signOnDate && a.signOnDate <= todayIso() ? a.signOnDate : todayIso());
                          }}
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          {t("contracts.signOn")}
                        </Button>
                      )}
                      {(extendable || extendableExt) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setExt({ months: 2, wage: k.basicWage, base: k.baseWage ?? suggestBaseWage(k.basicWage), currency: k.currency });
                            setExtending(k);
                          }}
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          {t("signing.extend")}
                        </Button>
                      )}
                    </div>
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

      <input ref={fileInput} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

      {creating && (
        <Dialog
          open
          onClose={() => setCreating(null)}
          title={<p className="font-semibold">{creating.existing ? t("contracts.createForThis") : t("contracts.new")}</p>}
        >
          <ContractForm data={data} existing={creating.existing} onCancel={() => setCreating(null)} onDone={() => setCreating(null)} />
        </Dialog>
      )}

      {extending && (
        <Dialog open onClose={() => setExtending(null)} title={<p className="font-semibold">{t("signing.extendTitle", { name: name(extending.crewId) })}</p>}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const created = await createExtension(extending, ext.months, ext.wage, ext.currency, ext.base);
              setExtending(null);
              await pdf(created);
            }}
          >
            <p className="text-sm text-muted-foreground">
              {t("signing.extendCurrent", { start: formatDate(extending.startDate, locale), end: formatDate(extending.endDate, locale) })}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("signing.extendMonths")} hint={t("contracts.endsOn", { date: formatDate(addMonths(extending.endDate, ext.months), locale) })}>
                <Select value={ext.months} onChange={(e) => setExt({ ...ext, months: Number(e.target.value) })}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {t("contracts.months", { n })}
                    </option>
                  ))}
                </Select>
              </Field>
              <WageFields
                total={ext.wage}
                base={ext.base}
                currency={ext.currency}
                onTotal={(n) => setExt({ ...ext, wage: n, base: suggestBaseWage(n) })}
                onBase={(n) => setExt({ ...ext, base: n })}
                onCurrency={(c) => setExt({ ...ext, currency: c })}
              />
            </div>
            <p className="text-xs text-muted-foreground">{t("signing.extendHint")}</p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setExtending(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit">
                <CalendarPlus className="h-4 w-4" />
                {t("signing.extendSubmit")}
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {signOn && (
        <Dialog open onClose={() => setSignOn(null)} title={<p className="font-semibold">{t("contracts.signOn")}</p>}>
          <p className="text-sm">{t("contracts.signOnConfirm", { name: name(signOn.crewId), vessel: vesselName(signOn.vesselId) })}</p>
          {signOn.relievesAssignmentId && (
            <p className="mt-2 text-sm text-muted-foreground">
              {t("contracts.signOnRelief", { name: name(data.assignments.find((x) => x.id === signOn.relievesAssignmentId)?.crewId ?? "") })}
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
