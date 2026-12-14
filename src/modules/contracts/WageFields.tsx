"use client";

import { Field, Input, Select } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Contract } from "@/domain/types";
import { formatMoney } from "@/lib/utils";
import { maxBaseWage, wageBreakdown } from "./wage";

/** Toplam aylık ücret + taban ücret girişi ve kontrattaki ücret dökümünün canlı önizlemesi */
export function WageFields({
  total,
  base,
  currency,
  onTotal,
  onBase,
  onCurrency,
}: {
  total: number;
  base: number;
  currency: Contract["currency"];
  onTotal: (n: number) => void;
  onBase: (n: number) => void;
  onCurrency?: (c: Contract["currency"]) => void;
}) {
  const { t, locale } = useI18n();
  const w = wageBreakdown(base || 0, total || 0);
  const m = (n: number) => formatMoney(n, currency, locale);
  const tooHigh = base > 0 && w.bonus < 0;

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="grid gap-2 sm:grid-cols-[1fr,1fr,90px]">
        <Field label={t("wage.total")} hint={t("wage.totalHint")}>
          <Input type="number" min={1} step="any" value={total} onChange={(e) => onTotal(Number(e.target.value))} required />
        </Field>
        <Field
          label={t("wage.base")}
          hint={tooHigh ? undefined : t("wage.baseHint")}
          error={tooHigh ? t("wage.baseTooHigh", { max: m(maxBaseWage(total)) }) : undefined}
        >
          <Input type="number" min={1} step="any" value={base} onChange={(e) => onBase(Number(e.target.value))} required />
        </Field>
        <Field label={t("profile.currency")}>
          <Select value={currency} onChange={(e) => onCurrency?.(e.target.value as Contract["currency"])} disabled={!onCurrency}>
            <option>USD</option>
            <option>EUR</option>
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-md border bg-muted/30 p-3 text-xs sm:grid-cols-3">
        {(
          [
            [t("wage.overtime"), w.overtime],
            [t("wage.leavePay"), w.leavePay],
            [t("wage.leaveSub"), w.leaveSubsistence],
            [t("wage.consolidated"), w.consolidated],
            [t("wage.bonus"), w.bonus],
            [t("wage.otRate"), w.overtimeRate],
          ] as [string, number][]
        ).map(([label, v]) => (
          <div key={label} className="flex justify-between gap-2">
            <span className="text-muted-foreground">{label}</span>
            <span className={v < 0 ? "font-medium text-red-600" : "font-medium"}>{m(v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
