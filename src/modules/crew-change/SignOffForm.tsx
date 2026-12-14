"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/I18nProvider";
import { daysOnLeave, displayStatus, reliefFor } from "@/domain/rules/crew";
import type { Assignment, CrewMember, Rank, SignOffReason } from "@/domain/types";
import { daysUntil, todayIso } from "@/lib/utils";
import { planSignOff } from "./service";

const REASONS: SignOffReason[] = ["contract_end", "personal", "medical", "company", "disciplinary", "other"];
const fieldClass = "h-9 w-full rounded-md border bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-primary";

/** Ayrılış planlama formu: tarih, liman, sebep, yerine gelecek personel */
export function SignOffForm({
  assignment,
  assignments,
  crew,
  ranks,
  onDone,
  onCancel,
}: {
  assignment: Assignment;
  assignments: Assignment[];
  crew: CrewMember[];
  ranks: Rank[];
  onDone: (summary: string) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const existingRelief = reliefFor(assignment.id, assignments);

  const [date, setDate] = useState(assignment.plannedSignOffDate ?? todayIso());
  const [port, setPort] = useState(assignment.signOffPort ?? "");
  const [reason, setReason] = useState<SignOffReason | "">(assignment.signOffReason ?? "");
  const [note, setNote] = useState(assignment.signOffNote ?? "");
  const [reliefKnown, setReliefKnown] = useState<"yes" | "no" | "">(existingRelief ? "yes" : "");
  const [reliefCrewId, setReliefCrewId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const rankById = new Map(ranks.map((r) => [r.id, r]));

  // Havuzdan seçilebilecek personel: gemide olmayan ve başka göreve planlanmamış olanlar (önce aynı rütbe)
  const candidates = useMemo(() => {
    const pool = crew
      .filter((c) => c.id !== assignment.crewId)
      .filter((c) => {
        const s = displayStatus(c, assignments);
        return s === "available" || s === "on_leave";
      })
      .sort((a, b) => (rankById.get(a.rankId)?.sortOrder ?? 99) - (rankById.get(b.rankId)?.sortOrder ?? 99));
    return {
      sameRank: pool.filter((c) => c.rankId === assignment.rankId),
      others: pool.filter((c) => c.rankId !== assignment.rankId),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crew, assignments, assignment]);

  const label = (c: CrewMember) => {
    const leave = daysOnLeave(c.id, assignments);
    const status = leave !== null ? t("crew.onLeaveDays", { n: leave }) : t(`status.${displayStatus(c, assignments)}`);
    return `${rankById.get(c.rankId)?.code} · ${c.firstName} ${c.lastName} · ${status}`;
  };

  const willHitRadar = reliefKnown === "no" && !existingRelief && date && daysUntil(date) <= 15;

  async function submit() {
    setError("");
    if (!date || !port.trim() || !reason) return setError(t("signOff.errRequired"));
    if (!existingRelief && !reliefKnown) return setError(t("signOff.errRelief"));
    if (reliefKnown === "yes" && !existingRelief && !reliefCrewId) return setError(t("signOff.errReliefPick"));
    setSaving(true);
    try {
      await planSignOff({
        assignmentId: assignment.id,
        signOffDate: date,
        port: port.trim(),
        reason,
        note: note.trim(),
        reliefCrewId: reliefKnown === "yes" && !existingRelief ? reliefCrewId : undefined,
      });
      const relief = crew.find((c) => c.id === reliefCrewId);
      onDone(
        relief
          ? t("signOff.doneWithRelief", { name: `${relief.firstName} ${relief.lastName}` })
          : existingRelief
            ? t("signOff.doneUpdated")
            : t("signOff.doneNoRelief"),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">{t("signOff.date")}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">{t("signOff.port")}</span>
          <input value={port} onChange={(e) => setPort(e.target.value)} placeholder="Santos, BR" className={fieldClass} />
        </label>
      </div>

      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("signOff.reason")}</span>
        <select value={reason} onChange={(e) => setReason(e.target.value as SignOffReason)} className={fieldClass}>
          <option value="">{t("signOff.selectReason")}</option>
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {t(`signOff.reasons.${r}`)}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("signOff.note")}</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder={t("signOff.notePlaceholder")}
          className="w-full rounded-md border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
        />
        <span className="text-xs text-muted-foreground">{t("signOff.noteHint")}</span>
      </label>

      {existingRelief ? (
        <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
          {t("signOff.reliefExists", {
            name: (() => {
              const c = crew.find((x) => x.id === existingRelief.crewId);
              return c ? `${c.firstName} ${c.lastName}` : "";
            })(),
          })}
        </p>
      ) : (
        <fieldset className="space-y-2 text-sm">
          <legend className="font-medium">{t("signOff.reliefQuestion")}</legend>
          <div className="flex gap-4">
            {(["yes", "no"] as const).map((v) => (
              <label key={v} className="flex items-center gap-2">
                <input type="radio" name="relief" checked={reliefKnown === v} onChange={() => setReliefKnown(v)} />
                {t(`signOff.${v}`)}
              </label>
            ))}
          </div>
          {reliefKnown === "yes" && (
            <select value={reliefCrewId} onChange={(e) => setReliefCrewId(e.target.value)} className={fieldClass}>
              <option value="">{t("signOff.pickRelief")}</option>
              {candidates.sameRank.length > 0 && (
                <optgroup label={t("signOff.sameRank", { rank: rankById.get(assignment.rankId)?.code ?? "" })}>
                  {candidates.sameRank.map((c) => (
                    <option key={c.id} value={c.id}>
                      {label(c)}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label={t("signOff.otherRanks")}>
                {candidates.others.map((c) => (
                  <option key={c.id} value={c.id}>
                    {label(c)}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
        </fieldset>
      )}

      {willHitRadar && (
        <p className="flex items-start gap-2 rounded-md bg-orange-50 p-3 text-sm text-orange-800 dark:bg-orange-950/30 dark:text-orange-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {t("signOff.radarWarning")}
        </p>
      )}

      <p className="text-xs text-muted-foreground">{t("signOff.notifyInfo")}</p>
      {error && <p className="text-sm font-medium text-red-600">{error}</p>}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          {t("signOff.cancel")}
        </Button>
        <Button onClick={submit} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("signOff.submit")}
        </Button>
      </div>
    </div>
  );
}
