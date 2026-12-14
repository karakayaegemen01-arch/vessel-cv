"use client";

import { Paperclip } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import { onboardAssignment, plannedAssignment } from "@/domain/rules/crew";
import type { Assignment, CrewMember, ExpenseCategory, Rank, TravelExpense } from "@/domain/types";
import { todayIso } from "@/lib/utils";
import { addExpense } from "./service";

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ["hotel", "transfer", "visa", "meal", "baggage", "other"];

export function ExpenseForm({ crew, ranks, assignments, onCancel, onDone }: { crew: CrewMember[]; ranks: Rank[]; assignments: Assignment[]; onCancel: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const sorted = [...crew].sort((a, b) => a.firstName.localeCompare(b.firstName, "tr"));
  const [crewId, setCrewId] = useState(sorted[0]?.id ?? "");
  const [f, setF] = useState({ category: "hotel" as ExpenseCategory, date: todayIso(), amount: 0, currency: "EUR" as TravelExpense["currency"], note: "" });
  const [receipt, setReceipt] = useState<string>("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = plannedAssignment(crewId, assignments) ?? onboardAssignment(crewId, assignments);
    await addExpense({ crewId, assignmentId: a?.id, ...f, note: f.note || undefined, receiptName: receipt || undefined });
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("contracts.crew")} className="sm:col-span-2">
          <Select value={crewId} onChange={(e) => setCrewId(e.target.value)}>
            {sorted.map((c) => (
              <option key={c.id} value={c.id}>
                {c.firstName} {c.lastName} · {ranks.find((r) => r.id === c.rankId)?.code}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("travel.category")}>
          <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as ExpenseCategory })}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`travel.categories.${c}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("travel.date")}>
          <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required />
        </Field>
        <Field label={t("travel.amount")}>
          <Input type="number" min={0} step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} required />
        </Field>
        <Field label={t("profile.currency")}>
          <Select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value as TravelExpense["currency"] })}>
            <option>EUR</option>
            <option>USD</option>
            <option>TRY</option>
          </Select>
        </Field>
        <Field label={t("travel.note")} className="sm:col-span-2">
          <Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
        <Field label={t("travel.receipt")} className="sm:col-span-2">
          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-dashed bg-card px-3 text-sm text-muted-foreground hover:bg-muted">
            <Paperclip className="h-4 w-4" />
            <span className="truncate">{receipt || t("contracts.chooseFile")}</span>
            <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => setReceipt(e.target.files?.[0]?.name ?? "")} />
          </label>
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!crewId || f.amount <= 0}>
          {t("travel.saveExpense")}
        </Button>
      </div>
    </form>
  );
}
