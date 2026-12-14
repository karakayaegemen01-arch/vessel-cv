"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Assignment, MasterRequestReason } from "@/domain/types";
import { todayIso } from "@/lib/utils";
import { sendMasterChangeRequest } from "./service";

const REASONS: MasterRequestReason[] = ["contract_end", "crew_request", "incompetent", "medical", "disciplinary", "other"];
const fieldClass = "h-9 w-full rounded-md border bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-primary";

/** Kaptanın ofise gönderdiği ayrılış / değişim talebi */
export function MasterRequestForm({ assignment, onDone, onCancel }: { assignment: Assignment; onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  const { user } = useSession();
  const [date, setDate] = useState(assignment.plannedSignOffDate ?? todayIso());
  const [reason, setReason] = useState<MasterRequestReason | "">("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (!date || !reason) return setError(t("masterRequest.errRequired"));
    if (reason === "other" && !note.trim()) return setError(t("masterRequest.errNote"));
    setSaving(true);
    try {
      await sendMasterChangeRequest({
        assignmentId: assignment.id,
        masterUserId: user?.id ?? "",
        requestedDate: date,
        reason,
        note: note.trim(),
      });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("masterRequest.date")}</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("masterRequest.reason")}</span>
        <select value={reason} onChange={(e) => setReason(e.target.value as MasterRequestReason)} className={fieldClass}>
          <option value="">{t("signOff.selectReason")}</option>
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {t(`masterRequest.reasons.${r}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("masterRequest.note")}</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder={t("masterRequest.notePlaceholder")}
          className="w-full rounded-md border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
        />
      </label>
      <p className="text-xs text-muted-foreground">{t("masterRequest.info")}</p>
      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          {t("signOff.cancel")}
        </Button>
        <Button onClick={submit} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("masterRequest.submit")}
        </Button>
      </div>
    </div>
  );
}
