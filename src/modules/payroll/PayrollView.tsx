"use client";

import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, FileDown, FileSpreadsheet, Paperclip, Plus, Send, Trash2, Undo2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { currentPeriod, lineSums, shiftPeriod } from "@/domain/rules/payroll";
import type { PaymentStatus, Payslip, PayrollItemType, User } from "@/domain/types";
import { PAYROLL_DEDUCTION_TYPES } from "@/domain/types";
import { cn, formatDate, todayIso } from "@/lib/utils";
import { buildXlsx, downloadBlob, type Cell } from "@/lib/xlsx/writeXlsx";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { downloadAllotmentPdf, downloadPayslipPdf, downloadPeriodPdf, type PeriodRow } from "./pdf";
import { adjustmentNotes, ConfirmCell, PayrollListTable, type ListRow } from "./PayrollListTable";
import { money2, PaymentBadge, PayslipCard } from "./PayslipCard";
import {
  addPayrollItem,
  attachPayslipFile,
  confirmPayslip,
  isLocked,
  periodLabel,
  publishPayslips,
  removePayrollItem,
  setPayment,
  undoConfirm,
  unpublishPayslip,
} from "./service";
import { usePayrollRows } from "./usePayrollRows";

type Row = ListRow;
type Tab = "slips" | "allotment" | "items";

const ITEM_TYPES: PayrollItemType[] = ["bonus", "overtime", "other", "advance", "slopchest", "deduction"];

export function PayrollView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [period, setPeriod] = useState(currentPeriod());
  const [vesselId, setVesselId] = useState("");
  const [tab, setTab] = useState<Tab>("slips");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, rows } = usePayrollRows(period);

  if (!data || !user) return <Loading />;

  const visible = rows.filter((r) => !vesselId || r.data.vesselId === vesselId);
  const drafts = visible.filter((r) => r.draft).map((r) => r.draft!);
  const open = rows.find((r) => r.key === openKey) ?? null;
  const isCurrent = period === currentPeriod();
  const by = user.fullName;

  // Para birimine göre toplamlar
  const add = (m: Map<string, number>, c: string, n: number) => n && m.set(c, (m.get(c) ?? 0) + n);
  const net = new Map<string, number>();
  const cash = new Map<string, number>();
  const travel = new Map<string, number>();
  for (const r of visible) {
    const s = lineSums(r.data);
    add(net, r.data.currency, r.data.net);
    add(cash, r.data.currency, s.advance + s.slopchest);
    s.travel.forEach((x) => add(travel, x.currency, x.amount));
  }
  const fmt = (m: Map<string, number>) => [...m.entries()].map(([c, v]) => money2(v, c, locale).replace(/[.,]\d{2}(?=\D*$)/, "")).join(" + ") || "—";
  const publishedN = visible.filter((r) => r.slip).length;
  const paidN = visible.filter((r) => r.slip?.toCrew.status === "paid").length;
  const confirmedN = visible.filter((r) => r.slip?.crewConfirm).length;
  const allConfirmed = visible.length > 0 && confirmedN === visible.length;

  const pdfRows: PeriodRow[] = visible.map((r) => ({ slip: r.data, crew: r.crew, rank: r.rank, vessel: r.vessel, published: !!r.slip }));
  const vName = vesselId ? data.vessels.find((v) => v.id === vesselId)?.name : undefined;

  async function publishAll() {
    setBusy(true);
    await publishPayslips(drafts, by);
    setBusy(false);
  }

  function excel() {
    const head: Cell[] = [
      t("payroll.crew"),
      t("payroll.rank"),
      t("payroll.vessel"),
      t("payroll.days"),
      t("payroll.currency"),
      t("payroll.monthlyWage"),
      t("payroll.line.advance"),
      t("payroll.slopchestShort"),
      t("payroll.line.travel_expense"),
      t("payroll.otherShort"),
      t("payroll.net"),
      t("payroll.notes"),
      t("payroll.allotment"),
      t("payroll.recipient"),
      t("payroll.allotmentIban"),
      t("payroll.toCrew"),
      t("payroll.crewIban"),
      t("payroll.confirm"),
      t("payroll.confirmDate"),
    ];
    const body: Cell[][] = visible.map((r) => {
      const s = lineSums(r.data);
      const travelMain = s.travel.find((x) => x.currency === r.data.currency)?.amount ?? 0;
      const travelOther = s.travel.filter((x) => x.currency !== r.data.currency).map((x) => `${x.amount} ${x.currency}`);
      const c = r.slip?.crewConfirm;
      return [
        `${r.crew?.firstName ?? ""} ${r.crew?.lastName ?? ""}`.trim(),
        r.rank?.code,
        r.vessel?.name,
        r.data.days,
        r.data.currency,
        r.data.monthlyWage,
        s.advance || null,
        s.slopchest || null,
        travelOther.length ? [travelMain ? `${travelMain} ${r.data.currency}` : "", ...travelOther].filter(Boolean).join(" + ") : travelMain || null,
        r2(s.otherAdd - s.otherDed) || null,
        r.data.net,
        adjustmentNotes(r.data, t, (n, cur) => `${n.toFixed(2)} ${cur}`)
          .map((n) => `${n.text} (${n.amount})`)
          .join("; "),
        r.data.allotment?.amount ?? null,
        r.data.allotment?.recipientName,
        r.data.allotment?.iban,
        r.data.toCrew.amount,
        r.data.toCrew.iban,
        c ? `${t(c.by === "crew" ? "payroll.confirmedByCrew" : "payroll.confirmedByOffice")} (${c.byName})` : "",
        c ? formatDate(c.at.slice(0, 10), locale) : "",
      ];
    });
    const sheetName = `${vName ?? t("payroll.allVessels")} ${period}`.replace(/[\\/?*[\]:]/g, " ").slice(0, 31);
    const blob = buildXlsx([
      {
        name: sheetName,
        rows: [head, ...body],
        widths: [24, 8, 16, 6, 8, 12, 11, 11, 12, 11, 12, 60, 12, 22, 30, 12, 30, 28, 12],
        boldRows: [0],
      },
    ]);
    downloadBlob(blob, `Maas_listesi_${(vName ?? "Tum_gemiler").replace(/\s+/g, "_")}_${period}.xlsx`);
  }

  const periodPicker = (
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
  );

  // Ana ekran: gemi kartları (tüm gemiler seçeneği yok; gemi seçilip içine girilir)
  if (!vesselId) {
    const fleet = data.vessels.filter((v) => !v.archived || rows.some((r) => r.data.vesselId === v.id));
    return (
      <div>
        <PageHeader title={t("nav.payroll")} subtitle={t("payroll.subtitle")} />
        <div className="mb-4 flex flex-wrap items-center gap-2">{periodPicker}</div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {fleet.map((v) => {
            const vr = rows.filter((r) => r.data.vesselId === v.id);
            const pub = vr.filter((r) => r.slip).length;
            const ok = vr.filter((r) => r.slip?.crewConfirm).length;
            const vNet = new Map<string, number>();
            vr.forEach((r) => add(vNet, r.data.currency, r.data.net));
            const state = !vr.length ? "none" : pub === 0 ? "draft" : pub < vr.length ? "partial" : ok === vr.length ? "confirmed" : "published";
            return (
              <button key={v.id} onClick={() => setVesselId(v.id)} disabled={!vr.length} className="group text-left disabled:opacity-60">
                <Card className="overflow-hidden transition-shadow group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-primary">
                  <div className="relative aspect-[16/7] overflow-hidden bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {v.imageUrl && (
                      <img src={v.imageUrl} alt={v.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4">
                      <p className="font-display text-lg font-bold text-white">{v.name}</p>
                      <p className="text-xs text-white/80">{t("payroll.cardPeriod", { p: periodLabel(period, locale) })}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 divide-x border-b text-center">
                    <div className="px-2 py-2">
                      <p className="font-display text-xl font-bold tabular-nums">{vr.length}</p>
                      <p className="text-[11px] text-muted-foreground">{t("payroll.crew")}</p>
                    </div>
                    <div className="px-2 py-2">
                      <p className="font-display text-xl font-bold tabular-nums">{fmt(vNet)}</p>
                      <p className="text-[11px] text-muted-foreground">{t("payroll.net")}</p>
                    </div>
                    <div className="px-2 py-2">
                      <p className="font-display text-xl font-bold tabular-nums">{pub ? `${ok}/${vr.length}` : "—"}</p>
                      <p className="text-[11px] text-muted-foreground">{t("payroll.sumConfirmed")}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <Badge tone={state === "confirmed" ? "green" : state === "published" || state === "partial" ? "blue" : "neutral"}>
                      {t(`payroll.cardState.${state}`, { p: pub, n: vr.length })}
                    </Badge>
                    {vr.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                        {t("payroll.openList")}
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={vName ?? t("nav.payroll")}
        subtitle={t("payroll.vesselSubtitle", { p: periodLabel(period, locale) })}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={excel} disabled={!allConfirmed} title={allConfirmed ? undefined : t("payroll.excelHint")}>
              <FileSpreadsheet className="h-4 w-4" />
              {t("payroll.excel")}
            </Button>
            <Button variant="outline" onClick={() => downloadPeriodPdf(period, pdfRows, vName)} disabled={!visible.length}>
              <FileDown className="h-4 w-4" />
              {t("payroll.periodPdf")}
            </Button>
            <Button variant="outline" onClick={() => downloadAllotmentPdf(period, pdfRows, vName)} disabled={!visible.some((r) => r.data.allotment)}>
              <FileDown className="h-4 w-4" />
              {t("payroll.allotmentPdf")}
            </Button>
          </div>
        }
      />

      {/* Dönem seçimi */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => setVesselId("")}>
          <ArrowLeft className="h-4 w-4" />
          {t("payroll.backToVessels")}
        </Button>
        {periodPicker}
        {drafts.length > 0 && (
          <Button onClick={publishAll} disabled={busy} className="ml-auto">
            <Send className="h-4 w-4" />
            {t("payroll.publishAll", { n: drafts.length })}
          </Button>
        )}
      </div>

      {isCurrent && (
        <p className="mb-4 rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {t("payroll.currentNote")}
        </p>
      )}

      {/* Özet */}
      <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-sm border bg-border lg:grid-cols-5">
        {[
          [t("payroll.sumCrew"), String(visible.length)],
          [t("payroll.sumNet"), fmt(net)],
          [t("payroll.sumCash"), fmt(cash)],
          [t("payroll.sumTravel"), fmt(travel)],
          [t("payroll.sumConfirmed"), `${confirmedN}/${visible.length}`],
        ].map(([k, v]) => (
          <div key={k} className="bg-card px-4 py-3">
            <p className="font-display text-2xl font-bold tabular-nums">{v}</p>
            <p className="text-xs text-muted-foreground">{k}</p>
          </div>
        ))}
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        {t("payroll.progress", { p: publishedN, paid: paidN, n: visible.length })}
        {!allConfirmed && visible.length > 0 && <> {t("payroll.excelHint")}</>}
      </p>

      <div className="mb-4 flex gap-1 border-b">
        {(["slips", "allotment", "items"] as Tab[]).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm",
              tab === k ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`payroll.tabs.${k}`)}
          </button>
        ))}
      </div>

      {tab === "slips" && (
        <Card className="overflow-x-auto">
          {visible.length === 0 ? (
            <CardContent className="text-sm text-muted-foreground">{t("payroll.empty")}</CardContent>
          ) : (
            <PayrollListTable
              rows={visible}
              showVessel={false}
              onOpen={setOpenKey}
              confirmAction={(r) =>
                r.slip && (
                  <Button size="sm" variant="outline" onClick={() => confirmPayslip(r.slip!, user)}>
                    {t("payroll.confirmOnBehalf")}
                  </Button>
                )
              }
              status={(r) => <SlipStatus row={r} />}
            />
          )}
        </Card>
      )}

      {tab === "allotment" && <AllotmentTab rows={visible} />}
      {tab === "items" && <ItemsTab period={period} rows={visible} items={data.items} by={by} />}

      <Dialog open={!!open} onClose={() => setOpenKey(null)} title={<span className="font-display text-lg font-bold">{t("payroll.slipTitle")}</span>}>
        {open && <SlipDetail row={open} by={by} user={user} />}
      </Dialog>
    </div>
  );
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function SlipStatus({ row }: { row: Row }) {
  const { t } = useI18n();
  if (!row.slip) return <Badge tone="neutral">{t("payroll.draft")}</Badge>;
  if (row.slip.toCrew.status === "failed" || row.slip.allotment?.status === "failed") return <Badge tone="red">{t("payroll.pay.failed")}</Badge>;
  const allPaid = row.slip.toCrew.status === "paid" && (!row.slip.allotment || row.slip.allotment.status === "paid");
  return allPaid ? <Badge tone="green">{t("payroll.pay.paid")}</Badge> : <Badge tone="blue">{t("payroll.published")}</Badge>;
}

function SlipDetail({ row, by, user }: { row: Row; by: string; user: User }) {
  const { t, locale } = useI18n();
  const [viewFile, setViewFile] = useState(false);
  const slip = row.slip;
  const ctx = { crew: row.crew, rank: row.rank, vessel: row.vessel };

  async function onFile(f?: File) {
    if (!f || !slip) return;
    await attachPayslipFile(slip, await readAttachedFile(f));
  }

  return (
    <div className="space-y-4">
      <PayslipCard slip={row.data} {...ctx} />

      {!slip ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-dashed p-3">
          <p className="text-sm text-muted-foreground">{t("payroll.draftHint")}</p>
          <Button onClick={() => publishPayslips([row.draft!], by)}>
            <Send className="h-4 w-4" />
            {t("payroll.publish")}
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border p-3">
            <div>
              <p className="mb-1 text-sm font-semibold">{t("payroll.confirmTitle")}</p>
              <ConfirmCell slip={slip} />
              {slip.crewConfirm && <p className="mt-1 text-xs text-muted-foreground">{slip.crewConfirm.byName}</p>}
            </div>
            {slip.crewConfirm ? (
              <Button variant="ghost" size="sm" onClick={() => undoConfirm(slip)}>
                <Undo2 className="h-3.5 w-3.5" />
                {t("payroll.undoConfirm")}
              </Button>
            ) : (
              <Button size="sm" onClick={() => confirmPayslip(slip, user)}>
                <CheckCircle2 className="h-4 w-4" />
                {t("payroll.confirmOnBehalf")}
              </Button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {slip.allotment && <PaymentControl slip={slip} target="allotment" status={slip.allotment.status} />}
            <PaymentControl slip={slip} target="crew" status={slip.toCrew.status} />
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            <Button variant="outline" onClick={() => downloadPayslipPdf(slip, ctx)}>
              <FileDown className="h-4 w-4" />
              {t("payroll.pdf")}
            </Button>
            {slip.file ? (
              <>
                <Button variant="outline" onClick={() => setViewFile(true)}>
                  <Paperclip className="h-4 w-4" />
                  {slip.file.name}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => attachPayslipFile(slip, undefined)}>
                  {t("common.remove")}
                </Button>
              </>
            ) : (
              <label className="inline-flex h-9 items-center gap-2 rounded-sm border border-dashed px-3 text-sm hover:bg-muted">
                <Paperclip className="h-4 w-4" />
                {t("payroll.attachFile")}
                <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
            )}
            {!isLocked(slip) && !slip.crewConfirm && (
              <Button variant="ghost" className="ml-auto" onClick={() => unpublishPayslip(slip)}>
                <Undo2 className="h-4 w-4" />
                {t("payroll.unpublish")}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("payroll.publishedBy", { by: slip.publishedBy, d: formatDate(slip.publishedAt.slice(0, 10), locale) })}
          </p>
          {viewFile && slip.file && <AttachedFileViewer file={slip.file} onClose={() => setViewFile(false)} />}
        </>
      )}
    </div>
  );
}

function PaymentControl({ slip, target, status }: { slip: Payslip; target: "crew" | "allotment"; status: PaymentStatus }) {
  const { t } = useI18n();
  const [ref, setRef] = useState("");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [failing, setFailing] = useState(false);

  return (
    <div className="space-y-2 rounded-sm border p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{t(target === "crew" ? "payroll.toCrew" : "payroll.allotmentPayment")}</p>
        <PaymentBadge status={status} />
      </div>
      {status === "paid" ? (
        <Button variant="ghost" size="sm" onClick={() => setPayment(slip, target, "scheduled", {})}>
          <Undo2 className="h-3.5 w-3.5" />
          {t("payroll.undoPaid")}
        </Button>
      ) : failing ? (
        <div className="space-y-2">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("payroll.failNote")} />
          <div className="flex gap-2">
            <Button size="sm" disabled={!note.trim()} onClick={() => setPayment(slip, target, "failed", { note: note.trim() })}>
              {t("common.save")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setFailing(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={t("payroll.reference")} />
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setPayment(slip, target, "paid", { reference: ref.trim() || undefined, date })}>
              {t("payroll.markPaid")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setFailing(true)}>
              {t("payroll.markFailed")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AllotmentTab({ rows }: { rows: Row[] }) {
  const { t, locale } = useI18n();
  const list = rows.filter((r) => r.data.allotment);
  if (!list.length)
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">{t("payroll.noAllotment")}</CardContent>
      </Card>
    );
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="px-3 py-2 text-left">{t("payroll.recipient")}</th>
            <th className="px-3 py-2 text-left">{t("payroll.bank")}</th>
            <th className="px-3 py-2 text-left">{t("payroll.crew")}</th>
            <th className="px-3 py-2 text-right">{t("payroll.amount")}</th>
            <th className="px-3 py-2 text-left">{t("payroll.status")}</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const a = r.data.allotment!;
            return (
              <tr key={r.key} className="border-t">
                <td className="px-3 py-2">
                  <p className="font-medium">{a.recipientName}</p>
                  <p className="text-xs text-muted-foreground">%{a.percent}</p>
                </td>
                <td className="px-3 py-2">
                  <p>{a.bankName}</p>
                  <p className="font-mono text-xs text-muted-foreground">{a.iban}</p>
                </td>
                <td className="px-3 py-2">
                  {r.crew?.firstName} {r.crew?.lastName} <span className="text-xs text-muted-foreground">{r.rank?.code}</span>
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{money2(a.amount, r.data.currency, locale)}</td>
                <td className="px-3 py-2">{r.slip ? <PaymentBadge status={a.status} /> : <Badge tone="neutral">{t("payroll.draft")}</Badge>}</td>
                <td className="px-3 py-2 text-right">
                  {r.slip && a.status !== "paid" && (
                    <Button size="sm" variant="outline" onClick={() => setPayment(r.slip!, "allotment", "paid", { date: todayIso() })}>
                      {t("payroll.markPaid")}
                    </Button>
                  )}
                  {!r.slip && <span className="text-xs text-muted-foreground">{t("payroll.publishFirst")}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function ItemsTab({ period, rows, items, by }: { period: string; rows: Row[]; items: import("@/domain/types").PayrollItem[]; by: string }) {
  const { t, locale } = useI18n();
  const crewIds = new Set(rows.map((r) => r.data.crewId));
  const people = rows.filter((r, i, all) => all.findIndex((x) => x.data.crewId === r.data.crewId) === i);
  const list = items.filter((i) => crewIds.has(i.crewId));
  const published = new Set(rows.filter((r) => r.slip).map((r) => r.data.crewId));
  const [form, setForm] = useState({ crewId: "", type: "advance" as PayrollItemType, amount: "", currency: "USD" as "USD" | "EUR" | "TRY", description: "" });
  const nameOf = (id: string) => {
    const r = rows.find((x) => x.data.crewId === id);
    return r?.crew ? `${r.crew.firstName} ${r.crew.lastName}` : id;
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = Number(form.amount.replace(",", "."));
    if (!form.crewId || !(amount > 0)) return;
    await addPayrollItem({
      crewId: form.crewId,
      type: form.type,
      period,
      amount,
      currency: form.currency,
      description: form.description.trim() || t(`payroll.line.${form.type === "overtime" ? "overtimeExtra" : form.type}`),
      createdBy: by,
    });
    setForm({ ...form, amount: "", description: "" });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="overflow-x-auto">
        {list.length === 0 ? (
          <CardContent className="text-sm text-muted-foreground">{t("payroll.noItems")}</CardContent>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="px-3 py-2 text-left">{t("payroll.crew")}</th>
                <th className="px-3 py-2 text-left">{t("payroll.item")}</th>
                <th className="px-3 py-2 text-right">{t("payroll.amount")}</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {list.map((i) => {
                const ded = PAYROLL_DEDUCTION_TYPES.includes(i.type);
                return (
                  <tr key={i.id} className="border-t">
                    <td className="px-3 py-2">{nameOf(i.crewId)}</td>
                    <td className="px-3 py-2">
                      <p>{t(`payroll.line.${i.type === "overtime" ? "overtimeExtra" : i.type}`)}</p>
                      <p className="text-xs text-muted-foreground">{i.description}</p>
                    </td>
                    <td className={cn("px-3 py-2 text-right tabular-nums", ded && "text-red-700 dark:text-red-400")}>
                      {ded ? "−" : "+"}
                      {money2(i.amount, i.currency, locale)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {i.type !== "travel_expense" && !published.has(i.crewId) && (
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

      <Card>
        <CardHeader>
          <CardTitle>
            <Plus className="h-4 w-4" />
            {t("payroll.addItem")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <Field label={t("payroll.crew")}>
              <Select value={form.crewId} onChange={(e) => setForm({ ...form, crewId: e.target.value })} required>
                <option value="">{t("common.select")}</option>
                {people
                  .filter((r) => !published.has(r.data.crewId))
                  .map((r) => (
                    <option key={r.data.crewId} value={r.data.crewId}>
                      {r.crew?.firstName} {r.crew?.lastName} ({r.rank?.code})
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label={t("payroll.itemType")}>
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as PayrollItemType })}>
                {ITEM_TYPES.map((k) => (
                  <option key={k} value={k}>
                    {t(`payroll.line.${k === "overtime" ? "overtimeExtra" : k}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-[1fr_90px] gap-2">
              <Field label={t("payroll.amount")}>
                <Input inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
              </Field>
              <Field label={t("payroll.currency")}>
                <Select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as "USD" })}>
                  <option>USD</option>
                  <option>EUR</option>
                  <option>TRY</option>
                </Select>
              </Field>
            </div>
            <Field label={t("payroll.description")}>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <Button type="submit" className="w-full">
              {t("common.add")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("payroll.itemHint")}</p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
