"use client";

import { AlertTriangle, Camera, FileText, Loader2, PenLine, ScanText } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile, CrewMember, ExpenseCategory, TravelExpense } from "@/domain/types";
import { cn, todayIso } from "@/lib/utils";
import { fileProblem } from "@/lib/ai/limits";
import type { ReadStage } from "@/lib/ai/readFile";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { readReceipt } from "./readReceipt";
import { submitExpense } from "./service";

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ["hotel", "transfer", "visa", "meal", "baggage", "other"];

/** Masraf girişi: fiş fotoğrafı / PDF yükleme veya elle yazma (elle girilen fişsiz masraf uyarısı) */
export function ExpenseEntryForm({
  crewOptions,
  defaultCrewId,
  assignmentFor,
  onDone,
  onCancel,
  pickCrew,
}: {
  /** Kaptanın "Personel Masrafı Ekle" akışı: personel seçimi her zaman gösterilir */
  pickCrew?: boolean;
  /** Kaptan için gemideki personel listesi; personel için yalnızca kendisi */
  crewOptions: CrewMember[];
  defaultCrewId: string;
  assignmentFor: (crewId: string) => string | undefined;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const { user } = useSession();
  const [crewId, setCrewId] = useState(defaultCrewId);
  const [mode, setMode] = useState<"file" | "manual">("file");
  const [receipt, setReceipt] = useState<AttachedFile | undefined>();
  const [f, setF] = useState({ category: "hotel" as ExpenseCategory, date: todayIso(), amount: "", currency: "EUR" as TravelExpense["currency"], note: "" });
  const [busy, setBusy] = useState(false);
  const [again, setAgain] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  // Fiş otomatik okuma
  const [reading, setReading] = useState<ReadStage | null>(null);
  const [read, setRead] = useState<{ n: number; low: string[]; ai: boolean } | "fail" | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const auto = (k: string) =>
    read && read !== "fail" && read.n > 0
      ? read.low.includes(k)
        ? "border-amber-400 bg-amber-50 dark:bg-amber-900/20"
        : "border-emerald-400 bg-emerald-50/60 dark:bg-emerald-900/20"
      : "";

  async function onReceipt(x: File) {
    const problem = fileProblem(x);
    setFileError(problem ? t(`autoRead.problem.${problem}`) : null);
    if (problem) return;
    setReceipt(await readAttachedFile(x));
    setRead(null);
    setReading("ai");
    const r = await readReceipt(x, (s) => setReading(s));
    setReading(null);
    if (!r) return setRead("fail");
    const today = todayIso();
    setF((prev) => ({
      ...prev,
      category: r.category ?? prev.category,
      date: r.date && r.date <= today ? r.date : prev.date,
      amount: r.amount ? String(r.amount) : prev.amount,
      currency: r.currency ?? prev.currency,
      note: prev.note || r.vendor || "",
    }));
    setRead({ n: [r.category, r.date, r.amount, r.currency].filter(Boolean).length, low: r.low ?? [], ai: r.source === "ai" });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    await submitExpense(
      {
        crewId,
        assignmentId: assignmentFor(crewId),
        category: f.category,
        date: f.date,
        amount: Number(f.amount),
        currency: f.currency,
        note: f.note || undefined,
        receipt: mode === "file" ? receipt : undefined,
      },
      user,
    );
    setBusy(false);
    if (again) {
      setSavedCount((n) => n + 1);
      setReceipt(undefined);
      setRead(null);
      setF({ ...f, amount: "", note: "" });
    } else onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {savedCount > 0 && (
        <p className="rounded-md bg-emerald-50 p-2 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
          {t("expenses.savedN", { n: savedCount })}
        </p>
      )}

      {(pickCrew || crewOptions.length > 1) && (
        <Field label={t("contracts.crew")}>
          <Select value={crewId} onChange={(e) => setCrewId(e.target.value)}>
            {crewOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.firstName} {c.lastName}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <div className="grid grid-cols-2 gap-2">
        {(["file", "manual"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg border p-3 text-sm",
              mode === m ? "border-primary bg-primary/5 font-medium text-primary" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {m === "file" ? <Camera className="h-4 w-4" /> : <PenLine className="h-4 w-4" />}
            {t(`expenses.mode.${m}`)}
          </button>
        ))}
      </div>

      {mode === "file" ? (
        <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed p-4 text-center text-sm text-muted-foreground hover:bg-muted">
          {receipt ? <FileText className="h-6 w-6 text-primary" /> : <Camera className="h-6 w-6" />}
          <span className={receipt ? "font-medium text-foreground" : ""}>{receipt ? receipt.name : t("expenses.pickReceipt")}</span>
          <span className="text-xs">{t("expenses.receiptTypes")}</span>
          <input
            type="file"
            accept="image/*,application/pdf"
            capture="environment"
            className="hidden"
            onChange={async (e) => {
              const x = e.target.files?.[0];
              if (x) await onReceipt(x);
            }}
          />
        </label>
      ) : (
        <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {t("expenses.manualWarning")}
        </p>
      )}

      {mode === "file" && fileError && <p className="text-sm text-red-600">{fileError}</p>}
      {mode === "file" && reading && (
        <p className="flex items-center gap-2 rounded-md bg-muted p-3 text-sm" data-testid="receipt-reading">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t(`autoRead.stage.${reading}`)}
        </p>
      )}
      {mode === "file" && !reading && read && (
        <p
          data-testid="receipt-read"
          className={cn(
            "flex items-start gap-2 rounded-md p-3 text-sm",
            read === "fail"
              ? "bg-amber-50 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200"
              : "bg-emerald-50 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200",
          )}
        >
          <ScanText className="mt-0.5 h-4 w-4 shrink-0" />
          {read === "fail"
            ? t("expenses.receiptReadFail")
            : `${t("expenses.receiptRead", { n: read.n })}${read.ai ? ` · ${t("autoRead.source.ai")}` : ""}. ${t(read.low.length ? "autoRead.checkYellow" : "autoRead.checkAll")}`}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("travel.category")}>
          <Select className={auto("category")} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as ExpenseCategory })}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`travel.categories.${c}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("travel.date")}>
          <Input type="date" className={auto("date")} max={todayIso()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required />
        </Field>
        <Field label={t("travel.amount")}>
          <Input
            type="number"
            data-testid="expense-amount"
            className={auto("amount")}
            inputMode="decimal"
            min={0.01}
            step="0.01"
            value={f.amount}
            onChange={(e) => setF({ ...f, amount: e.target.value })}
            required
          />
        </Field>
        <Field label={t("profile.currency")}>
          <Select className={auto("currency")} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value as TravelExpense["currency"] })}>
            <option>EUR</option>
            <option>USD</option>
            <option>TRY</option>
          </Select>
        </Field>
        <Field label={t("travel.note")} className="sm:col-span-2">
          <Textarea
            value={f.note}
            onChange={(e) => setF({ ...f, note: e.target.value })}
            placeholder={t("expenses.notePlaceholder")}
            required={mode === "manual"}
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" variant="outline" disabled={busy || !!reading || (mode === "file" && !receipt)} onClick={() => setAgain(true)}>
          {t("expenses.saveAndNew")}
        </Button>
        <Button type="submit" disabled={busy || !!reading || (mode === "file" && !receipt)} onClick={() => setAgain(false)}>
          {t("expenses.submit")}
        </Button>
      </div>
    </form>
  );
}
