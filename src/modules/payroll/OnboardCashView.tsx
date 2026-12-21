"use client";

import { ChevronLeft, ChevronRight, Coins, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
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
import { currentPeriod, shiftPeriod } from "@/domain/rules/payroll";
import type { PayrollItem } from "@/domain/types";
import { cn, formatDate, todayIso } from "@/lib/utils";
import { PayrollListTable } from "./PayrollListTable";
import { money2, PayslipCard } from "./PayslipCard";
import { addOnboardItem, periodLabel, removePayrollItem } from "./service";
import { usePayrollRows } from "./usePayrollRows";

type Tab = "entries" | "list";
type Kind = "advance" | "slopchest";

/** Gemi hesabı: gemide verilen nakit avans ve slopchest girişleri + geminin onaylı maaş listesi */
export function OnboardCashView() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("entries");
  return (
    <div>
      <PageHeader title={t("nav.onboardCash")} subtitle={t("onboardCash.subtitle")} />
      <div className="mb-4 flex gap-1 border-b">
        {(["entries", "list"] as Tab[]).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm",
              tab === k ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`onboardCash.tabs.${k}`)}
          </button>
        ))}
      </div>
      {tab === "entries" ? <Entries /> : <VesselPayrollList />}
    </div>
  );
}

function Entries() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const vesselId = user?.vesselId ?? "";
  const [form, setForm] = useState({
    crewId: "",
    type: "slopchest" as Kind,
    date: todayIso(),
    amount: "",
    currency: "USD" as PayrollItem["currency"],
    note: "",
  });
  const [saved, setSaved] = useState<string | null>(null);
  const [kind, setKind] = useState<"" | Kind>("");

  const { data } = useRepoQuery(
    async (r) => {
      const [crew, assignments, ranks, items, slips] = await Promise.all([
        r.crew.list(),
        r.assignments.list(),
        r.reference.listRanks(),
        r.payroll.listItems(),
        r.payroll.listPayslips(),
      ]);
      return { crew, assignments, ranks, items, slips };
    },
    [vesselId],
  );

  const onboard = useMemo(() => {
    if (!data) return [];
    return data.assignments
      .filter((a) => a.vesselId === vesselId && a.status === "onboard")
      .map((a) => ({ a, crew: data.crew.find((c) => c.id === a.crewId), rank: data.ranks.find((r) => r.id === a.rankId) }))
      .sort((x, y) => (x.rank?.sortOrder ?? 0) - (y.rank?.sortOrder ?? 0));
  }, [data, vesselId]);

  if (!data || !user) return <Loading />;

  const entries = data.items
    .filter((i) => i.vesselId === vesselId && (i.type === "advance" || i.type === "slopchest") && (!kind || i.type === kind))
    .sort((a, b) => (b.date ?? b.createdAt).localeCompare(a.date ?? a.createdAt));
  const isDeducted = (i: PayrollItem) => data.slips.some((s) => s.crewId === i.crewId && s.period === i.period);
  const nameOf = (id: string) => {
    const c = data.crew.find((x) => x.id === id);
    return c ? `${c.firstName} ${c.lastName}` : id;
  };
  const rankOf = (id: string) => onboard.find((o) => o.a.crewId === id)?.rank?.code;

  // Bu ay toplamları
  const cur = currentPeriod();
  const totals = new Map<string, number>();
  data.items
    .filter((i) => i.vesselId === vesselId && i.period === cur && (i.type === "advance" || i.type === "slopchest"))
    .forEach((i) => totals.set(`${i.type}:${i.currency}`, (totals.get(`${i.type}:${i.currency}`) ?? 0) + i.amount));
  const tot = (k: Kind) =>
    [...totals.entries()]
      .filter(([key]) => key.startsWith(k))
      .map(([key, v]) => money2(v, key.split(":")[1], locale))
      .join(" + ") || "—";

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = Number(form.amount.replace(",", "."));
    if (!form.crewId || !(amount > 0) || !user) return;
    const period = await addOnboardItem(
      {
        crewId: form.crewId,
        type: form.type,
        date: form.date,
        amount,
        currency: form.currency,
        description: form.note.trim() || t(`payroll.line.${form.type}`),
      },
      user,
    );
    setSaved(t("onboardCash.saved", { name: nameOf(form.crewId), p: periodLabel(period, locale) }));
    setForm({ ...form, amount: "", note: "" });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>
            <Coins className="h-4 w-4" />
            {t("onboardCash.newEntry")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-sm border p-1">
              {(["slopchest", "advance"] as Kind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setForm({ ...form, type: k })}
                  className={cn("rounded-sm px-2 py-1.5 text-sm", form.type === k ? "bg-ink font-semibold text-white dark:bg-primary" : "hover:bg-muted")}
                >
                  {t(`onboardCash.kind.${k}`)}
                </button>
              ))}
            </div>
            <Field label={t("payroll.crew")}>
              <Select value={form.crewId} onChange={(e) => setForm({ ...form, crewId: e.target.value })} required>
                <option value="">{t("common.select")}</option>
                {onboard.map(({ a, crew, rank }) => (
                  <option key={a.id} value={a.crewId}>
                    {crew?.firstName} {crew?.lastName} ({rank?.code})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("onboardCash.date")}>
              <Input type="date" value={form.date} max={todayIso()} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            </Field>
            <div className="grid grid-cols-[1fr_90px] gap-2">
              <Field label={t("payroll.amount")}>
                <Input inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
              </Field>
              <Field label={t("payroll.currency")}>
                <Select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as PayrollItem["currency"] })}>
                  <option>USD</option>
                  <option>EUR</option>
                  <option>TRY</option>
                </Select>
              </Field>
            </div>
            <Field label={t("onboardCash.note")}>
              <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={t(`onboardCash.notePh.${form.type}`)} />
            </Field>
            <Button type="submit" className="w-full">
              {t("onboardCash.save")}
            </Button>
            {saved && <p className="rounded-sm bg-emerald-50 px-2 py-1.5 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{saved}</p>}
            <p className="text-xs text-muted-foreground">{t("onboardCash.hint")}</p>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border bg-border">
          {(["slopchest", "advance"] as Kind[]).map((k) => (
            <div key={k} className="bg-card px-4 py-3">
              <p className="font-display text-2xl font-bold tabular-nums">{tot(k)}</p>
              <p className="text-xs text-muted-foreground">{t("onboardCash.monthTotal", { k: t(`onboardCash.kind.${k}`), p: periodLabel(cur, locale) })}</p>
            </div>
          ))}
        </div>
        <Card className="overflow-x-auto">
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <p className="font-semibold">{t("onboardCash.entries")}</p>
            <Select value={kind} onChange={(e) => setKind(e.target.value as "" | Kind)} className="w-40">
              <option value="">{t("onboardCash.allKinds")}</option>
              <option value="slopchest">{t("onboardCash.kind.slopchest")}</option>
              <option value="advance">{t("onboardCash.kind.advance")}</option>
            </Select>
          </div>
          {entries.length === 0 ? (
            <CardContent className="text-sm text-muted-foreground">{t("onboardCash.empty")}</CardContent>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left">{t("onboardCash.date")}</th>
                  <th className="px-3 py-2 text-left">{t("payroll.crew")}</th>
                  <th className="px-3 py-2 text-left">{t("payroll.item")}</th>
                  <th className="px-3 py-2 text-right">{t("payroll.amount")}</th>
                  <th className="px-3 py-2 text-left">{t("payroll.status")}</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {entries.map((i) => {
                  const done = isDeducted(i);
                  return (
                    <tr key={i.id} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2">{i.date ? formatDate(i.date, locale) : "—"}</td>
                      <td className="px-3 py-2">
                        <p className="font-medium">{nameOf(i.crewId)}</p>
                        <p className="text-xs text-muted-foreground">{rankOf(i.crewId)}</p>
                      </td>
                      <td className="px-3 py-2">
                        <p>{t(`onboardCash.kind.${i.type}`)}</p>
                        <p className="text-xs text-muted-foreground">{i.description}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-red-700 dark:text-red-400">
                        −{money2(i.amount, i.currency, locale)}
                      </td>
                      <td className="px-3 py-2">
                        {done ? (
                          <Badge tone="green">{t("onboardCash.deducted", { p: periodLabel(i.period, locale) })}</Badge>
                        ) : (
                          <Badge tone="yellow">{t("onboardCash.willDeduct", { p: periodLabel(i.period, locale) })}</Badge>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {!done && (
                          <Button variant="ghost" size="icon" onClick={() => removePayrollItem(i.id)} aria-label={t("common.remove")}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}

/** Ofisin yayınladığı maaş listesi (gemi sadece görür; teyit durumu dahil) */
function VesselPayrollList() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [period, setPeriod] = useState(shiftPeriod(currentPeriod(), -1));
  const [openKey, setOpenKey] = useState<string | null>(null);
  const { data, rows } = usePayrollRows(period);
  if (!data) return <Loading />;
  const mine = rows.filter((r) => r.slip && r.data.vesselId === user?.vesselId);
  const open = mine.find((r) => r.key === openKey);
  const ok = mine.filter((r) => r.slip?.crewConfirm).length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-sm border bg-card">
          <Button variant="ghost" size="icon" onClick={() => setPeriod(shiftPeriod(period, -1))} aria-label={t("payroll.prevMonth")}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-36 text-center font-display font-bold capitalize">{periodLabel(period, locale)}</span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setPeriod(shiftPeriod(period, 1))}
            aria-label={t("payroll.nextMonth")}
            disabled={period >= currentPeriod()}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        {mine.length > 0 && <p className="text-sm text-muted-foreground">{t("onboardCash.confirmProgress", { ok, n: mine.length })}</p>}
      </div>
      <Card className="overflow-x-auto">
        {mine.length === 0 ? (
          <CardContent className="text-sm text-muted-foreground">{t("onboardCash.notPublished")}</CardContent>
        ) : (
          <PayrollListTable rows={mine} showVessel={false} onOpen={setOpenKey} />
        )}
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">{t("onboardCash.listHint")}</p>
      <Dialog open={!!open} onClose={() => setOpenKey(null)} title={<span className="font-display text-lg font-bold">{t("payroll.slipTitle")}</span>}>
        {open && <PayslipCard slip={open.data} crew={open.crew} rank={open.rank} vessel={open.vessel} maskBank />}
      </Dialog>
    </div>
  );
}
