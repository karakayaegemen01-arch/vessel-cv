"use client";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { PayslipDraft } from "@/domain/rules/payroll";
import type { CrewMember, PaymentStatus, Payslip, Rank, Vessel } from "@/domain/types";
import { formatDate } from "@/lib/utils";
import { periodLabel } from "./service";

export function money2(n: number, currency: string, locale: "tr" | "en") {
  return new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-GB", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    n,
  );
}

export function maskIban(iban?: string) {
  if (!iban) return "—";
  const clean = iban.replace(/\s/g, "");
  return `${clean.slice(0, 4)} •••• •••• ${clean.slice(-4)}`;
}

const payTone: Record<PaymentStatus, BadgeTone> = { scheduled: "yellow", paid: "green", failed: "red" };

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const { t } = useI18n();
  return <Badge tone={payTone[status]}>{t(`payroll.pay.${status}`)}</Badge>;
}

/** Bordro görünümü (ofis ve portal ortak) */
export function PayslipCard({
  slip,
  crew,
  rank,
  vessel,
  maskBank,
}: {
  slip: Payslip | PayslipDraft;
  crew?: CrewMember;
  rank?: Rank;
  vessel?: Vessel;
  /** Portalda IBAN'ı kısaltarak göster */
  maskBank?: boolean;
}) {
  const { t, locale } = useI18n();
  const m = (n: number, c: string) => money2(n, c, locale);
  const label = (code: string, kind: string, text?: string) => {
    const key = code === "overtime" && kind === "addition" ? "overtimeExtra" : code;
    const base = t(`payroll.line.${key}`);
    return text && kind !== "earning" && text !== base ? `${base}: ${text}` : base;
  };
  const iban = (x?: string) => (maskBank ? maskIban(x) : (x ?? "—"));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-display text-xl font-bold capitalize">{periodLabel(slip.period, locale)}</p>
          <p className="text-sm text-muted-foreground">
            {crew ? `${crew.firstName} ${crew.lastName} • ` : ""}
            {rank?.code} • {vessel?.name}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          {formatDate(slip.signOn, locale)} – {formatDate(slip.signOff, locale)} • {t("payroll.daysValue", { n: slip.days })}
        </p>
      </div>

      <div className="overflow-hidden rounded-sm border">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="px-3 py-2 text-left">{t("payroll.item")}</th>
              <th className="px-3 py-2 text-right">{t("payroll.earning")}</th>
              <th className="px-3 py-2 text-right">{t("payroll.deduction")}</th>
            </tr>
          </thead>
          <tbody>
            {slip.lines.map((l, i) => (
              <tr key={i} className="border-t">
                <td className="px-3 py-1.5">{label(l.code, l.kind, l.label)}</td>
                <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums">{l.kind !== "deduction" ? m(l.amount, l.currency) : ""}</td>
                <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums text-red-700 dark:text-red-400">
                  {l.kind === "deduction" ? `−${m(l.amount, l.currency)}` : ""}
                </td>
              </tr>
            ))}
            <tr className="border-t bg-muted/60 font-semibold">
              <td className="px-3 py-2">{t("payroll.total")}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{m(slip.gross, slip.currency)}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{slip.deductions ? `−${m(slip.deductions, slip.currency)}` : "—"}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="relative flex items-center justify-between overflow-hidden rounded-sm bg-ink px-4 py-3 text-white">
        <span className="text-sm text-ink-muted">{t("payroll.netPayable")}</span>
        <span className="font-display text-3xl font-light tabular-nums">{m(slip.net, slip.currency)}</span>
        <span className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />
      </div>
      {slip.otherCurrency.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("payroll.otherCurrency")}: {slip.otherCurrency.map((o) => m(o.amount, o.currency)).join(", ")}
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {slip.allotment && (
          <div className="rounded-sm border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted-foreground">{t("payroll.allotmentTo", { p: slip.allotment.percent })}</p>
              <PaymentBadge status={slip.allotment.status} />
            </div>
            <p className="mt-1 font-semibold">{slip.allotment.recipientName}</p>
            <p className="text-xs text-muted-foreground">
              {slip.allotment.bankName} • {iban(slip.allotment.iban)}
            </p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums">{m(slip.allotment.amount, slip.currency)}</p>
            {slip.allotment.paidAt && (
              <p className="text-xs text-muted-foreground">
                {t("payroll.paidOn", { d: formatDate(slip.allotment.paidAt.slice(0, 10), locale) })}
                {slip.allotment.reference ? ` • ${slip.allotment.reference}` : ""}
              </p>
            )}
            {slip.allotment.note && <p className="text-xs text-red-700 dark:text-red-400">{slip.allotment.note}</p>}
          </div>
        )}
        <div className="rounded-sm border p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-muted-foreground">{t("payroll.toCrew")}</p>
            <PaymentBadge status={slip.toCrew.status} />
          </div>
          <p className="mt-1 font-semibold">{slip.toCrew.bankName ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{iban(slip.toCrew.iban)}</p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">{m(slip.toCrew.amount, slip.currency)}</p>
          {slip.toCrew.paidAt && (
            <p className="text-xs text-muted-foreground">
              {t("payroll.paidOn", { d: formatDate(slip.toCrew.paidAt.slice(0, 10), locale) })}
              {slip.toCrew.reference ? ` • ${slip.toCrew.reference}` : ""}
            </p>
          )}
          {slip.toCrew.note && <p className="text-xs text-red-700 dark:text-red-400">{slip.toCrew.note}</p>}
        </div>
      </div>
    </div>
  );
}
