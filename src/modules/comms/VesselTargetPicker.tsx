"use client";

import { useI18n } from "@/core/i18n/I18nProvider";
import type { Vessel } from "@/domain/types";

/** Hedef gemi seçimi: hiçbiri seçili değilse tüm filo */
export function VesselTargetPicker({ vessels, value, onChange }: { vessels: Vessel[]; value: string[]; onChange: (v: string[]) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      <label className="flex items-center gap-1.5 rounded-md border px-2 py-1">
        <input type="checkbox" checked={value.length === 0} onChange={() => onChange([])} />
        {t("comms.allFleet")}
      </label>
      {vessels.map((v) => (
        <label key={v.id} className="flex items-center gap-1.5 rounded-md border px-2 py-1">
          <input
            type="checkbox"
            checked={value.includes(v.id)}
            onChange={(e) => onChange(e.target.checked ? [...value, v.id] : value.filter((x) => x !== v.id))}
          />
          {v.name}
        </label>
      ))}
    </div>
  );
}

export function targetLabel(vessels: Vessel[], ids: string[] | undefined, allLabel: string) {
  if (!ids || ids.length === 0) return allLabel;
  return ids.map((id) => vessels.find((v) => v.id === id)?.name ?? id).join(", ");
}
