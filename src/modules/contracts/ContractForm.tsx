"use client";

import { AlertTriangle, Paperclip } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import { onboardAssignment, plannedAssignment } from "@/domain/rules/crew";
import type { Assignment, AttachedFile, Contract, CrewDocument, CrewMember, Rank, Vessel } from "@/domain/types";
import { formatDate, todayIso } from "@/lib/utils";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { addMonths, assignWithContract } from "./service";

export interface ContractFormData {
  crew: CrewMember[];
  ranks: Rank[];
  vessels: Vessel[];
  assignments: Assignment[];
  contracts: Contract[];
  documents: CrewDocument[];
}

const DEFAULT_PORT: Record<string, string> = { "v-anadolu": "Santos, BR", "v-ege": "Rotterdam, NL" };

/** Gemiye atama + kontrat formu. `existing` verilirse ayrılış planlamasında oluşan planlı görev için kontrat yazılır. */
export function ContractForm({
  data,
  existing,
  onCancel,
  onDone,
}: {
  data: ContractFormData;
  existing?: Assignment;
  onCancel: () => void;
  onDone: () => void;
}) {
  const { t, locale } = useI18n();

  // Gemide veya planlı görevi olmayan personel atanabilir
  const candidates = useMemo(
    () =>
      data.crew
        .filter((c) => !onboardAssignment(c.id, data.assignments) && !plannedAssignment(c.id, data.assignments))
        .sort((a, b) => a.rankId.localeCompare(b.rankId)),
    [data],
  );

  const [crewId, setCrewId] = useState(existing?.crewId ?? candidates[0]?.id ?? "");
  const crew = data.crew.find((c) => c.id === crewId);
  const [vesselId, setVesselId] = useState(existing?.vesselId ?? data.vessels[0]?.id ?? "");
  const [rankId, setRankId] = useState(existing?.rankId ?? crew?.rankId ?? "");
  const [signOnDate, setSignOnDate] = useState(existing?.signOnDate ?? todayIso());
  const [port, setPort] = useState(existing?.signOnPort ?? DEFAULT_PORT[vesselId] ?? "");
  const [months, setMonths] = useState(4);
  const [relieves, setRelieves] = useState(existing?.relievesAssignmentId ?? "");
  const [currency, setCurrency] = useState<Contract["currency"]>("USD");
  const [file, setFile] = useState<AttachedFile | undefined>();
  const [busy, setBusy] = useState(false);

  const suggestWage = (rid: string, cid: string) =>
    data.contracts.filter((k) => k.crewId === cid && k.rankId === rid).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]?.basicWage ??
    data.contracts.filter((k) => k.rankId === rid).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]?.basicWage ??
    data.ranks.find((r) => r.id === rid)?.baseWage ??
    0;
  const [wage, setWage] = useState(() => suggestWage(rankId, crewId));

  const onboardOnVessel = data.assignments
    .filter((a) => a.vesselId === vesselId && a.status === "onboard")
    .filter((a) => !data.assignments.some((p) => p.status === "planned" && p.relievesAssignmentId === a.id && p.id !== existing?.id))
    .sort((a, b) => Number(b.rankId === rankId) - Number(a.rankId === rankId) || (a.plannedSignOffDate ?? "").localeCompare(b.plannedSignOffDate ?? ""));

  const endDate = signOnDate ? addMonths(signOnDate, months) : "";
  const expiring = data.documents.filter((d) => d.crewId === crewId && d.expiresAt && endDate && d.expiresAt < endDate);

  function pickCrew(id: string) {
    setCrewId(id);
    const c = data.crew.find((x) => x.id === id);
    if (c) {
      setRankId(c.rankId);
      setWage(suggestWage(c.rankId, c.id));
    }
  }

  function pickVessel(id: string) {
    setVesselId(id);
    setPort(DEFAULT_PORT[id] ?? "");
    setRelieves("");
  }

  function pickRelieves(id: string) {
    setRelieves(id);
    const a = data.assignments.find((x) => x.id === id);
    if (a?.plannedSignOffDate) setSignOnDate(a.plannedSignOffDate < todayIso() ? todayIso() : a.plannedSignOffDate);
    if (a?.signOffPort) setPort(a.signOffPort);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await assignWithContract({
      crewId,
      vesselId,
      rankId,
      signOnDate,
      signOnPort: port,
      durationMonths: months,
      basicWage: wage,
      currency,
      relievesAssignmentId: relieves || undefined,
      signedFile: file,
      existingAssignmentId: existing?.id,
    });
    setBusy(false);
    onDone();
  }

  const name = (id: string) => {
    const c = data.crew.find((x) => x.id === id);
    return c ? `${c.firstName} ${c.lastName}` : "";
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("contracts.crew")} className="sm:col-span-2">
          {existing ? (
            <Input value={name(existing.crewId)} disabled />
          ) : (
            <Select value={crewId} onChange={(e) => pickCrew(e.target.value)} required>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {data.ranks.find((r) => r.id === c.rankId)?.code} · {c.firstName} {c.lastName}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t("profile.vessel")}>
          <Select value={vesselId} onChange={(e) => pickVessel(e.target.value)} disabled={!!existing}>
            {data.vessels.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("users.rank")}>
          <Select
            value={rankId}
            onChange={(e) => {
              setRankId(e.target.value);
              setWage(suggestWage(e.target.value, crewId));
            }}
          >
            {data.ranks.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code} · {r.name[locale]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("contracts.relieves")} className="sm:col-span-2" hint={t("contracts.relievesHint")}>
          <Select value={relieves} onChange={(e) => pickRelieves(e.target.value)}>
            <option value="">{t("contracts.noRelief")}</option>
            {onboardOnVessel.map((a) => (
              <option key={a.id} value={a.id}>
                {data.ranks.find((r) => r.id === a.rankId)?.code} · {name(a.crewId)} · {t("fleet.plannedSignOff")}: {formatDate(a.plannedSignOffDate, locale)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("contracts.signOnDate")}>
          <Input type="date" value={signOnDate} onChange={(e) => setSignOnDate(e.target.value)} required />
        </Field>
        <Field label={t("contracts.port")}>
          <Input value={port} onChange={(e) => setPort(e.target.value)} required />
        </Field>
        <Field label={t("contracts.duration")} hint={endDate ? t("contracts.endsOn", { date: formatDate(endDate, locale) }) : undefined}>
          <Select value={months} onChange={(e) => setMonths(Number(e.target.value))}>
            {[2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <option key={n} value={n}>
                {t("contracts.months", { n })}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-[1fr,90px] gap-2">
          <Field label={t("contracts.wage")}>
            <Input type="number" min={1} step="any" value={wage} onChange={(e) => setWage(Number(e.target.value))} required />
          </Field>
          <Field label={t("profile.currency")}>
            <Select value={currency} onChange={(e) => setCurrency(e.target.value as Contract["currency"])}>
              <option>USD</option>
              <option>EUR</option>
            </Select>
          </Field>
        </div>
        <Field label={t("signing.officeFileLabel")} className="sm:col-span-2" hint={file ? file.name : t("contracts.fileHint")}>
          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-dashed bg-card px-3 text-sm text-muted-foreground hover:bg-muted">
            <Paperclip className="h-4 w-4" />
            {file ? file.name : t("contracts.chooseFile")}
            <input
              type="file"
              accept="application/pdf,image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setFile(await readAttachedFile(f));
              }}
            />
          </label>
        </Field>
      </div>

      {expiring.length > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
          <p className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            {t("contracts.docsExpireWarning")}
          </p>
          <ul className="mt-1 list-disc pl-6 text-amber-900/80 dark:text-amber-200/80">
            {expiring.map((d) => (
              <li key={d.id}>
                {d.title} · {formatDate(d.expiresAt, locale)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={busy || !crewId}>
          {t("contracts.save")}
        </Button>
      </div>
    </form>
  );
}
