"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { notifyDataChanged } from "@/core/events";
import { useI18n } from "@/core/i18n/I18nProvider";
import { getRepositories } from "@/data/provider";
import { ageOf, monthsAndDays } from "@/domain/rules/crew";
import type { Allotment, BankAccount, CrewIdentity, CrewMember, NextOfKin } from "@/domain/types";
import { formatDate, formatMoney } from "@/lib/utils";
import { CrewDocumentsSection } from "@/modules/documents/CrewDocumentsSection";
import { SigningCell } from "@/modules/contracts/SigningCell";
import { EditableCard, InfoGrid } from "./EditableCard";
import type { CrewProfileData } from "./useCrewProfile";

async function saveCrew(id: string, patch: Partial<CrewMember>) {
  await getRepositories().crew.update(id, patch);
  notifyDataChanged();
}

const RELATIONS: NextOfKin["relation"][] = ["spouse", "mother", "father", "sibling"];

/** Kontrat ve Annex-1 için gereken kimlik alanları */
const IDENTITY_FIELDS: (keyof CrewIdentity)[] = [
  "fatherName",
  "birthPlace",
  "nationalId",
  "sgkNo",
  "homePhone",
  "registryPort",
  "registryNo",
  "repatriationPlace",
];

/* ---------------- Kişisel ---------------- */
export function PersonalTab({ data, canEdit }: { data: CrewProfileData; canEdit: boolean }) {
  const { t, locale } = useI18n();
  const m = data.member!;
  const [form, setForm] = useState(m);
  const [kin, setKin] = useState(m.nextOfKin);
  const [idf, setIdf] = useState<CrewIdentity>(m.identity ?? {});
  const service = monthsAndDays(m.companyJoinDate);
  const rank = data.ranks.find((r) => r.id === m.rankId);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <EditableCard
        title={t("profile.personal")}
        canEdit={canEdit}
        onStartEdit={() => setForm(m)}
        onSave={() =>
          saveCrew(m.id, {
            firstName: form.firstName,
            lastName: form.lastName,
            birthDate: form.birthDate,
            phone: form.phone,
            email: form.email,
            rankId: form.rankId,
            isRegular: form.isRegular,
            nationality: form.nationality,
          })
        }
        view={
          <InfoGrid
            items={[
              [t("users.firstName"), m.firstName],
              [t("users.lastName"), m.lastName],
              [t("users.rank"), `${rank?.code} · ${rank?.name[locale]}`],
              [t("users.birthDate"), `${formatDate(m.birthDate, locale)} (${t("portal.ageValue", { n: ageOf(m.birthDate) })})`],
              [t("profile.nationality"), m.nationality],
              [t("auth.phone"), m.phone],
              [t("profile.email"), m.email],
              [t("profile.joinDate"), `${formatDate(m.companyJoinDate, locale)} · ${t("portal.seniorityValue", { m: service.months, d: service.days })}`],
              [t("profile.regular"), m.isRegular ? t("common.yes") : t("common.no")],
              [t("profile.account"), data.account ? t(`roles.${data.account.role}`) : t("profile.noAccount")],
            ]}
          />
        }
        form={
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("users.firstName")}>
              <Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
            </Field>
            <Field label={t("users.lastName")}>
              <Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
            </Field>
            <Field label={t("users.rank")}>
              <Select value={form.rankId} onChange={(e) => setForm({ ...form, rankId: e.target.value })}>
                {data.ranks.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name[locale]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("users.birthDate")}>
              <Input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} required />
            </Field>
            <Field label={t("profile.nationality")}>
              <Input value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} />
            </Field>
            <Field label={t("auth.phone")}>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </Field>
            <Field label={t("profile.email")}>
              <Input type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value || undefined })} />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" checked={form.isRegular} onChange={(e) => setForm({ ...form, isRegular: e.target.checked })} />
              {t("profile.regular")}
            </label>
          </div>
        }
      />

      <EditableCard
        title={t("identity.title")}
        canEdit={canEdit}
        onStartEdit={() => setIdf(m.identity ?? {})}
        onSave={() => saveCrew(m.id, { identity: idf })}
        view={<InfoGrid items={IDENTITY_FIELDS.map((k) => [t(`identity.${k}`), m.identity?.[k]] as [string, string | undefined])} />}
        form={
          <div className="grid gap-3 sm:grid-cols-2">
            <p className="text-xs text-muted-foreground sm:col-span-2">{t("identity.hint")}</p>
            {IDENTITY_FIELDS.map((k) => (
              <Field key={k} label={t(`identity.${k}`)}>
                <Input
                  value={idf[k] ?? ""}
                  inputMode={k === "nationalId" || k === "sgkNo" ? "numeric" : undefined}
                  maxLength={k === "nationalId" ? 11 : undefined}
                  onChange={(e) => setIdf({ ...idf, [k]: e.target.value || undefined })}
                />
              </Field>
            ))}
          </div>
        }
      />

      <EditableCard
        title={t("profile.nextOfKin")}
        canEdit={canEdit}
        onStartEdit={() => setKin(m.nextOfKin)}
        onSave={() => saveCrew(m.id, { nextOfKin: kin })}
        view={
          <InfoGrid
            items={[
              [t("profile.kinName"), m.nextOfKin.name],
              [t("profile.relation"), m.nextOfKin.name ? t(`fleet.kin.${m.nextOfKin.relation}`) : ""],
              [t("fleet.kinPhone"), m.nextOfKin.phone],
            ]}
          />
        }
        form={
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("profile.kinName")}>
              <Input value={kin.name} onChange={(e) => setKin({ ...kin, name: e.target.value })} required />
            </Field>
            <Field label={t("profile.relation")}>
              <Select value={kin.relation} onChange={(e) => setKin({ ...kin, relation: e.target.value as NextOfKin["relation"] })}>
                {RELATIONS.map((r) => (
                  <option key={r} value={r}>
                    {t(`fleet.kin.${r}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("fleet.kinPhone")} className="sm:col-span-2">
              <Input value={kin.phone} onChange={(e) => setKin({ ...kin, phone: e.target.value })} required />
            </Field>
          </div>
        }
      />
    </div>
  );
}

/* ---------------- Adres ---------------- */
export function AddressTab({ data, canEdit }: { data: CrewProfileData; canEdit: boolean }) {
  const { t } = useI18n();
  const m = data.member!;
  const empty = { line: "", district: "", city: m.city, postalCode: "" };
  const [a, setA] = useState(m.address ?? empty);
  return (
    <EditableCard
      title={t("profile.address")}
      canEdit={canEdit}
      onStartEdit={() => setA(m.address ?? empty)}
      onSave={() => saveCrew(m.id, { address: a, city: a.city })}
      view={
        <InfoGrid
          items={[
            [t("profile.addressLine"), m.address?.line],
            [t("profile.district"), m.address?.district],
            [t("users.city"), m.address?.city ?? m.city],
            [t("profile.postalCode"), m.address?.postalCode],
          ]}
        />
      }
      form={
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("profile.addressLine")} className="sm:col-span-2">
            <Input value={a.line} onChange={(e) => setA({ ...a, line: e.target.value })} required />
          </Field>
          <Field label={t("profile.district")}>
            <Input value={a.district} onChange={(e) => setA({ ...a, district: e.target.value })} />
          </Field>
          <Field label={t("users.city")}>
            <Input value={a.city} onChange={(e) => setA({ ...a, city: e.target.value })} required />
          </Field>
          <Field label={t("profile.postalCode")}>
            <Input value={a.postalCode} onChange={(e) => setA({ ...a, postalCode: e.target.value })} />
          </Field>
        </div>
      }
    />
  );
}

/* ---------------- Banka / Allotment ---------------- */
export function BankTab({ data, canEdit }: { data: CrewProfileData; canEdit: boolean }) {
  const { t, locale } = useI18n();
  const m = data.member!;
  const emptyBank: BankAccount = { bankName: "", accountHolder: `${m.firstName} ${m.lastName}`, iban: "TR", currency: "USD" };
  const emptyAllot: Allotment = { recipientName: m.nextOfKin.name, relation: m.nextOfKin.relation, bankName: "", iban: "TR", percent: 30 };
  const [bank, setBank] = useState(m.bank ?? emptyBank);
  const [allot, setAllot] = useState<Allotment | null>(m.allotment ?? null);
  const [adv, setAdv] = useState<BankAccount>(m.advanceAccount ?? emptyBank);
  const active = data.contracts.find((k) => k.status === "active") ?? data.contracts[0];
  const ibanOk = (v: string) => /^TR\d{2}[\d ]{20,30}$/.test(v.replace(/\s+/g, " ").trim());

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <EditableCard
        title={t("profile.bank")}
        canEdit={canEdit}
        onStartEdit={() => setBank(m.bank ?? emptyBank)}
        onSave={() => saveCrew(m.id, { bank })}
        view={
          <InfoGrid
            items={[
              [t("profile.bankName"), m.bank?.bankName],
              [t("profile.accountHolder"), m.bank?.accountHolder],
              [t("identity.branch"), m.bank?.branch],
              [t("identity.accountNo"), m.bank?.accountNo],
              [
                "IBAN",
                <span key="i" className="font-mono">
                  {m.bank?.iban}
                </span>,
              ],
              [t("profile.currency"), m.bank?.currency],
            ]}
          />
        }
        form={
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("profile.bankName")}>
              <Input value={bank.bankName} onChange={(e) => setBank({ ...bank, bankName: e.target.value })} required />
            </Field>
            <Field label={t("profile.accountHolder")}>
              <Input value={bank.accountHolder} onChange={(e) => setBank({ ...bank, accountHolder: e.target.value })} required />
            </Field>
            <Field label={t("identity.branch")}>
              <Input value={bank.branch ?? ""} onChange={(e) => setBank({ ...bank, branch: e.target.value || undefined })} />
            </Field>
            <Field label={t("identity.accountNo")}>
              <Input value={bank.accountNo ?? ""} onChange={(e) => setBank({ ...bank, accountNo: e.target.value || undefined })} />
            </Field>
            <Field label="IBAN" className="sm:col-span-2" error={bank.iban.length > 4 && !ibanOk(bank.iban) ? t("profile.ibanInvalid") : undefined}>
              <Input className="font-mono" value={bank.iban} onChange={(e) => setBank({ ...bank, iban: e.target.value.toUpperCase() })} required />
            </Field>
            <Field label={t("profile.currency")}>
              <Select value={bank.currency} onChange={(e) => setBank({ ...bank, currency: e.target.value as BankAccount["currency"] })}>
                <option>USD</option>
                <option>EUR</option>
                <option>TRY</option>
              </Select>
            </Field>
          </div>
        }
      />

      <EditableCard
        title={t("profile.allotment")}
        canEdit={canEdit}
        onStartEdit={() => setAllot(m.allotment ?? null)}
        onSave={() => saveCrew(m.id, { allotment: allot ?? undefined })}
        view={
          m.allotment ? (
            <InfoGrid
              items={[
                [t("profile.recipient"), `${m.allotment.recipientName} · ${t(`fleet.kin.${m.allotment.relation}`)}`],
                [t("profile.bankName"), m.allotment.bankName],
                [
                  "IBAN",
                  <span key="i" className="font-mono">
                    {m.allotment.iban}
                  </span>,
                ],
                [
                  t("profile.percent"),
                  active
                    ? `%${m.allotment.percent} · ${formatMoney((active.basicWage * m.allotment.percent) / 100, active.currency, locale)} / ${t("profile.month")}`
                    : `%${m.allotment.percent}`,
                ],
              ]}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("profile.noAllotment")}</p>
          )
        }
        form={
          allot ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("profile.recipient")}>
                <Input value={allot.recipientName} onChange={(e) => setAllot({ ...allot, recipientName: e.target.value })} required />
              </Field>
              <Field label={t("profile.relation")}>
                <Select value={allot.relation} onChange={(e) => setAllot({ ...allot, relation: e.target.value as NextOfKin["relation"] })}>
                  {RELATIONS.map((r) => (
                    <option key={r} value={r}>
                      {t(`fleet.kin.${r}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("profile.bankName")}>
                <Input value={allot.bankName} onChange={(e) => setAllot({ ...allot, bankName: e.target.value })} required />
              </Field>
              <Field label={t("profile.percent")}>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={allot.percent}
                  onChange={(e) => setAllot({ ...allot, percent: Number(e.target.value) })}
                  required
                />
              </Field>
              <Field label="IBAN" className="sm:col-span-2" error={allot.iban.length > 4 && !ibanOk(allot.iban) ? t("profile.ibanInvalid") : undefined}>
                <Input className="font-mono" value={allot.iban} onChange={(e) => setAllot({ ...allot, iban: e.target.value.toUpperCase() })} required />
              </Field>
              <Button type="button" variant="ghost" size="sm" className="justify-self-start text-red-600" onClick={() => setAllot(null)}>
                <Trash2 className="h-3.5 w-3.5" />
                {t("profile.removeAllotment")}
              </Button>
            </div>
          ) : (
            <Button type="button" variant="outline" onClick={() => setAllot(emptyAllot)}>
              <Plus className="h-4 w-4" />
              {t("profile.addAllotment")}
            </Button>
          )
        }
      />

      <EditableCard
        title={t("identity.advance")}
        canEdit={canEdit}
        onStartEdit={() => setAdv(m.advanceAccount ?? emptyBank)}
        onSave={() => saveCrew(m.id, { advanceAccount: adv.bankName ? adv : undefined })}
        view={
          m.advanceAccount ? (
            <InfoGrid
              items={[
                [t("profile.bankName"), m.advanceAccount.bankName],
                [t("identity.branch"), m.advanceAccount.branch],
                [t("identity.accountNo"), m.advanceAccount.accountNo],
                [
                  "IBAN",
                  <span key="i" className="font-mono">
                    {m.advanceAccount.iban}
                  </span>,
                ],
              ]}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("identity.noAdvance")}</p>
          )
        }
        form={
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("profile.bankName")}>
              <Input value={adv.bankName} onChange={(e) => setAdv({ ...adv, bankName: e.target.value })} />
            </Field>
            <Field label={t("identity.branch")}>
              <Input value={adv.branch ?? ""} onChange={(e) => setAdv({ ...adv, branch: e.target.value || undefined })} />
            </Field>
            <Field label={t("identity.accountNo")}>
              <Input value={adv.accountNo ?? ""} onChange={(e) => setAdv({ ...adv, accountNo: e.target.value || undefined })} />
            </Field>
            <Field label="IBAN" error={adv.iban.length > 4 && !ibanOk(adv.iban) ? t("profile.ibanInvalid") : undefined}>
              <Input className="font-mono" value={adv.iban} onChange={(e) => setAdv({ ...adv, iban: e.target.value.toUpperCase() })} />
            </Field>
          </div>
        }
      />
    </div>
  );
}

/* ---------------- Deniz hizmeti ---------------- */
function daysBetween(a: string, b: string) {
  return Math.max(0, Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000));
}

function fmtDuration(days: number, t: (k: string, p?: Record<string, string | number>) => string) {
  const y = Math.floor(days / 365);
  const mo = Math.floor((days % 365) / 30.4);
  const d = Math.round(days - y * 365 - mo * 30.4);
  return y > 0 ? t("profile.duration", { y, m: mo, d }) : t("portal.seniorityValue", { m: mo, d });
}

export function SeaServiceTab({ data, canEdit }: { data: CrewProfileData; canEdit: boolean }) {
  const { t, locale } = useI18n();
  const m = data.member!;
  const today = new Date().toISOString().slice(0, 10);
  const [adding, setAdding] = useState(false);
  const [rec, setRec] = useState({ company: "", vesselName: "", vesselType: "Bulk Carrier", rankId: m.rankId, signOn: "", signOff: "" });

  const internal = data.assignments
    .filter((a) => (a.status === "completed" || a.status === "onboard") && a.signOnDate)
    .map((a) => {
      const end = a.actualSignOffDate ?? (a.status === "onboard" ? today : (a.plannedSignOffDate ?? today));
      const vessel = data.vessels.find((v) => v.id === a.vesselId);
      return {
        id: a.id,
        company: t("profile.ourCompany"),
        vesselName: vessel?.name ?? "—",
        vesselType: vessel ? t(`fleet.types.${vessel.type}`) : "",
        rankId: a.rankId,
        signOn: a.signOnDate!,
        signOff: end,
        ongoing: a.status === "onboard",
        ours: true,
      };
    });
  const external = data.seaService.map((s) => ({ ...s, ongoing: false, ours: false }));
  const rows = [...internal, ...external].sort((a, b) => b.signOn.localeCompare(a.signOn));
  const total = rows.reduce((s, r) => s + daysBetween(r.signOn, r.signOff), 0);
  const ours = internal.reduce((s, r) => s + daysBetween(r.signOn, r.signOff), 0);

  async function add(e: FormEvent) {
    e.preventDefault();
    await getRepositories().crew.addSeaService({ ...rec, crewId: m.id });
    notifyDataChanged();
    setAdding(false);
    setRec({ ...rec, company: "", vesselName: "", signOn: "", signOff: "" });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("profile.totalSea")}</p>
          <p className="mt-1 text-lg font-semibold">{fmtDuration(total, t)}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("profile.withUs")}</p>
          <p className="mt-1 text-lg font-semibold">{fmtDuration(ours, t)}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("profile.contracts")}</p>
          <p className="mt-1 text-lg font-semibold">{rows.length}</p>
        </div>
      </div>

      <Card className="overflow-x-auto">
        <CardHeader>
          <CardTitle>{t("profile.seaService")}</CardTitle>
          {canEdit && (
            <Button variant="outline" size="sm" onClick={() => setAdding((v) => !v)}>
              <Plus className="h-3.5 w-3.5" />
              {t("profile.addService")}
            </Button>
          )}
        </CardHeader>
        {adding && (
          <form onSubmit={add} className="grid gap-3 border-b p-4 sm:grid-cols-3">
            <Field label={t("profile.company")}>
              <Input value={rec.company} onChange={(e) => setRec({ ...rec, company: e.target.value })} required />
            </Field>
            <Field label={t("profile.vessel")}>
              <Input value={rec.vesselName} onChange={(e) => setRec({ ...rec, vesselName: e.target.value })} required />
            </Field>
            <Field label={t("profile.vesselType")}>
              <Input value={rec.vesselType} onChange={(e) => setRec({ ...rec, vesselType: e.target.value })} required />
            </Field>
            <Field label={t("users.rank")}>
              <Select value={rec.rankId} onChange={(e) => setRec({ ...rec, rankId: e.target.value })}>
                {data.ranks.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("fleet.colSignOn")}>
              <Input type="date" value={rec.signOn} onChange={(e) => setRec({ ...rec, signOn: e.target.value })} required />
            </Field>
            <Field label={t("profile.signOff")}>
              <Input type="date" min={rec.signOn} value={rec.signOff} onChange={(e) => setRec({ ...rec, signOff: e.target.value })} required />
            </Field>
            <div className="flex justify-end gap-2 sm:col-span-3">
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit">{t("common.save")}</Button>
            </div>
          </form>
        )}
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t("profile.company")}</th>
              <th className="px-4 py-2.5 font-medium">{t("profile.vessel")}</th>
              <th className="px-4 py-2.5 font-medium">{t("users.rank")}</th>
              <th className="px-4 py-2.5 font-medium">{t("fleet.colSignOn")}</th>
              <th className="px-4 py-2.5 font-medium">{t("profile.signOff")}</th>
              <th className="px-4 py-2.5 font-medium">{t("profile.days")}</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap px-4 py-2.5">{r.ours ? <Badge tone="blue">{r.company}</Badge> : r.company}</td>
                <td className="px-4 py-2.5">
                  <p className="whitespace-nowrap font-medium">{r.vesselName}</p>
                  <p className="text-xs text-muted-foreground">{r.vesselType}</p>
                </td>
                <td className="px-4 py-2.5">{data.ranks.find((x) => x.id === r.rankId)?.code}</td>
                <td className="whitespace-nowrap px-4 py-2.5">{formatDate(r.signOn, locale)}</td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  {r.ongoing ? <Badge tone="green">{t("profile.ongoing")}</Badge> : formatDate(r.signOff, locale)}
                </td>
                <td className="px-4 py-2.5">{daysBetween(r.signOn, r.signOff)}</td>
                <td className="px-2 py-2.5 text-right">
                  {canEdit && !r.ours && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={t("common.delete")}
                      onClick={async () => {
                        await getRepositories().crew.removeSeaService(r.id);
                        notifyDataChanged();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ---------------- Belgeler ---------------- */
export function DocumentsTab({ data }: { data: CrewProfileData }) {
  return <CrewDocumentsSection docs={data.documents} crew={data.member!} />;
}

/* ---------------- Kontratlar ---------------- */
export function ContractsTab({ data, showWage }: { data: CrewProfileData; showWage: boolean }) {
  const { t, locale } = useI18n();
  const rows = [...data.contracts].sort((a, b) => b.startDate.localeCompare(a.startDate));
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-medium">{t("profile.vessel")}</th>
            <th className="px-4 py-2.5 font-medium">{t("users.rank")}</th>
            <th className="px-4 py-2.5 font-medium">{t("contracts.period")}</th>
            {showWage && <th className="px-4 py-2.5 font-medium">{t("fleet.colWage")}</th>}
            <th className="px-4 py-2.5 font-medium">{t("contracts.status")}</th>
            <th className="px-4 py-2.5 font-medium">{t("signing.title")}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((k) => (
            <tr key={k.id}>
              <td className="whitespace-nowrap px-4 py-2.5 font-medium">{data.vessels.find((v) => v.id === k.vesselId)?.name}</td>
              <td className="px-4 py-2.5">{data.ranks.find((r) => r.id === k.rankId)?.code}</td>
              <td className="whitespace-nowrap px-4 py-2.5">
                {formatDate(k.startDate, locale)} – {formatDate(k.endDate, locale)}
                <span className="block text-xs text-muted-foreground">{t("contracts.months", { n: k.durationMonths })}</span>
              </td>
              {showWage && <td className="whitespace-nowrap px-4 py-2.5">{formatMoney(k.basicWage, k.currency, locale)}</td>}
              <td className="px-4 py-2.5">
                <Badge tone={k.status === "active" ? "green" : k.status === "draft" ? "yellow" : "neutral"}>{t(`contracts.statuses.${k.status}`)}</Badge>
                {k.status === "active" && (
                  <span className="ml-1">
                    <ExpiryChip expiresAt={k.endDate} />
                  </span>
                )}
              </td>
              <td className="px-4 py-2.5">
                <SigningCell contract={k} />
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                {t("common.noItems")}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </Card>
  );
}
