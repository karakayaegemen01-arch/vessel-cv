"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/core/i18n/I18nProvider";
import { lineSums, type PayslipDraft } from "@/domain/rules/payroll";
import type { CrewMember, Payslip, Rank, Vessel } from "@/domain/types";
import { cn, formatDate } from "@/lib/utils";

const RED = "text-red-700 dark:text-red-400";
const GREEN = "text-emerald-700 dark:text-emerald-400";
const MUTED = "text-muted-foreground";
import { money2 } from "./PayslipCard";

export interface ListRow {
  key: string;
  draft?: PayslipDraft;
  slip?: Payslip;
  data: PayslipDraft | Payslip;
  crew?: CrewMember;
  rank?: Rank;
  vessel?: Vessel;
}

/** Bordrodaki ek ödeme ve kesintilerin açıklamaları (ör. "Slopchest: sigara, kantin −$45,00") */
export function adjustmentNotes(
  slip: Pick<Payslip, "lines">,
  t: (k: string) => string,
  fmt: (n: number, c: string) => string,
): { text: string; amount: string; deduction: boolean }[] {
  return slip.lines
    .filter((l) => l.kind !== "earning")
    .map((l) => {
      const base = t(`payroll.line.${l.code === "overtime" ? "overtimeExtra" : l.code}`);
      const text = l.label && l.label !== base && !l.label.startsWith(base) ? `${base}: ${l.label}` : (l.label ?? base);
      const deduction = l.kind === "deduction";
      return { text, amount: `${deduction ? "−" : "+"}${fmt(l.amount, l.currency)}`, deduction };
    });
}

/** Teyit durumu metni */
export function ConfirmCell({ slip, action }: { slip?: Payslip; action?: ReactNode }) {
  const { t, locale } = useI18n();
  if (!slip) return <span className="text-muted-foreground">—</span>;
  if (slip.crewConfirm)
    return (
      <span className="inline-flex flex-col">
        <span className="inline-flex w-fit items-center rounded-sm bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
          {t(slip.crewConfirm.by === "crew" ? "payroll.confirmedByCrew" : "payroll.confirmedByOffice")}
        </span>
        <span className="text-[11px] text-muted-foreground">{formatDate(slip.crewConfirm.at.slice(0, 10), locale)}</span>
      </span>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center rounded-sm bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
        {t("payroll.notConfirmed")}
      </span>
      {action}
    </span>
  );
}

/** Maaş listesi tablosu (ofis ve gemi ortak): brüt yok; avans, slopchest, yol masrafı, net, allotment, teyit */
export function PayrollListTable({
  rows,
  showVessel,
  onOpen,
  confirmAction,
  status,
}: {
  rows: ListRow[];
  showVessel: boolean;
  onOpen: (key: string) => void;
  confirmAction?: (row: ListRow) => ReactNode;
  status?: (row: ListRow) => ReactNode;
}) {
  const { t, locale } = useI18n();
  const m = (n: number, c: string) => (n ? money2(n, c, locale) : "—");
  const notes = (r: ListRow) => adjustmentNotes(r.data, t, (n, c) => money2(n, c, locale));
  return (
    <table className="w-full text-sm">
      <thead>
        <tr>
          <th className="px-3 py-2 text-left">{t("payroll.crew")}</th>
          {showVessel && <th className="px-3 py-2 text-left">{t("payroll.vessel")}</th>}
          <th className="px-3 py-2 text-right">{t("payroll.days")}</th>
          <th className="px-3 py-2 text-right">{t("payroll.monthlyWage")}</th>
          <th className="px-3 py-2 text-right">{t("payroll.line.advance")}</th>
          <th className="px-3 py-2 text-right">{t("payroll.slopchestShort")}</th>
          <th className="px-3 py-2 text-right">{t("payroll.line.travel_expense")}</th>
          <th className="px-3 py-2 text-right">{t("payroll.net")}</th>
          <th className="px-3 py-2 text-right">{t("payroll.allotment")}</th>
          <th className="px-3 py-2 text-left">{t("payroll.notes")}</th>
          <th className="px-3 py-2 text-left">{t("payroll.confirm")}</th>
          {status && <th className="px-3 py-2 text-left">{t("payroll.status")}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const s = lineSums(r.data);
          const c = r.data.currency;
          return (
            <tr key={r.key} onClick={() => onOpen(r.key)} className="cursor-pointer border-t hover:bg-muted/40">
              <td className="px-3 py-2">
                <p className="font-medium">
                  {r.crew?.firstName} {r.crew?.lastName}
                </p>
                <p className="text-xs text-muted-foreground">{r.rank?.code}</p>
              </td>
              {showVessel && <td className="px-3 py-2">{r.vessel?.name}</td>}
              <td className="px-3 py-2 text-right tabular-nums">{r.data.days}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money2(r.data.monthlyWage, c, locale)}</td>
              <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", s.advance ? RED : MUTED)}>{s.advance ? `−${m(s.advance, c)}` : "—"}</td>
              <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", s.slopchest ? RED : MUTED)}>
                {s.slopchest ? `−${m(s.slopchest, c)}` : "—"}
              </td>
              <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", s.travel.length ? GREEN : MUTED)}>
                {s.travel.length ? s.travel.map((x) => `+${money2(x.amount, x.currency, locale)}`).join(" ") : "—"}
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">{money2(r.data.net, c, locale)}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{r.data.allotment ? money2(r.data.allotment.amount, c, locale) : "—"}</td>
              <td className="min-w-56 px-3 py-2 text-xs">
                {notes(r).length ? (
                  <ul className="space-y-0.5">
                    {notes(r).map((n, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span className="text-muted-foreground">{n.text}</span>
                        <span className={cn("whitespace-nowrap tabular-nums", n.deduction ? RED : GREEN)}>{n.amount}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className={MUTED}>—</span>
                )}
              </td>
              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                <ConfirmCell slip={r.slip} action={confirmAction?.(r)} />
              </td>
              {status && <td className="px-3 py-2">{status(r)}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
