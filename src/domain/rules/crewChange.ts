import type { Assignment } from "@/domain/types";
import { daysUntil } from "@/lib/utils";
import { displayStatus, reliefFor } from "./crew";
import type { CrewMember } from "@/domain/types";

export interface CrewChangeRow {
  key: string;
  date: string;
  vesselId: string;
  port: string | null;
  rankId: string;
  offCrewId: string | null; // ayrılan
  onCrewId: string | null; // katılan (null = belirlenmedi)
  /** Ayrılan personelin görevi (yerine personel atamak için) */
  offAssignmentId: string | null;
}

/** Önümüzdeki `days` gün içindeki crew change programı (ayrılan ↔ katılan eşleşmeli) */
export function upcomingCrewChanges(assignments: Assignment[], days = 15): CrewChangeRow[] {
  const inWindow = (d: string | null) => !!d && daysUntil(d) <= days;
  const rows: CrewChangeRow[] = [];
  const covered = new Set<string>();

  // Katılımlar (varsa yerine geçtiği kişiyle)
  for (const p of assignments.filter((a) => a.status === "planned" && inWindow(a.signOnDate))) {
    const relieved = p.relievesAssignmentId ? assignments.find((a) => a.id === p.relievesAssignmentId) : undefined;
    if (relieved) covered.add(relieved.id);
    rows.push({
      key: p.id,
      date: p.signOnDate as string,
      vesselId: p.vesselId,
      port: p.signOnPort,
      rankId: p.rankId,
      offCrewId: relieved?.crewId ?? null,
      onCrewId: p.crewId,
      offAssignmentId: relieved?.id ?? null,
    });
  }

  // Ayrılışlar (yerine gelen katılım penceredeyse yukarıda eşleşti)
  for (const a of assignments.filter((x) => x.status === "onboard" && inWindow(x.plannedSignOffDate))) {
    if (covered.has(a.id)) continue;
    const relief = reliefFor(a.id, assignments);
    rows.push({
      key: a.id,
      date: relief?.signOnDate ?? (a.plannedSignOffDate as string),
      vesselId: a.vesselId,
      port: relief?.signOnPort ?? a.signOffPort,
      rankId: a.rankId,
      offCrewId: a.crewId,
      onCrewId: relief?.crewId ?? null,
      offAssignmentId: a.id,
    });
  }
  return rows;
}

/** Yerine gelebilecek personel: ayrılanla AYNI rütbede, müsait veya izinde (gemide / başka göreve planlı değil) */
export function reliefCandidates(rankId: string, crew: CrewMember[], assignments: Assignment[], excludeCrewId?: string) {
  return crew
    .filter((c) => c.id !== excludeCrewId && c.rankId === rankId)
    .filter((c) => {
      const s = displayStatus(c, assignments);
      return s === "available" || s === "on_leave";
    });
}
