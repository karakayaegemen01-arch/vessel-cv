// Personel durumu, gemide/izinde geçen gün, rölyef ve birlikte çalışma hesapları.
import type { Assignment, CrewMember, CrewRequest, CrewDocument } from "@/domain/types";
import { daysUntil } from "@/lib/utils";
import { getExpiryLevel } from "./expiry";

export type CrewDisplayStatus = "onboard" | "planned" | "on_leave" | "available" | "inactive";

export function onboardAssignment(crewId: string, assignments: Assignment[]) {
  return assignments.find((a) => a.crewId === crewId && a.status === "onboard");
}

export function plannedAssignment(crewId: string, assignments: Assignment[]) {
  return assignments.find((a) => a.crewId === crewId && a.status === "planned");
}

/** Son gerçekleşen ayrılış tarihi */
export function lastSignOffDate(crewId: string, assignments: Assignment[]): string | null {
  const dates = assignments
    .filter((a) => a.crewId === crewId && a.status === "completed" && a.actualSignOffDate)
    .map((a) => a.actualSignOffDate as string)
    .sort();
  return dates.at(-1) ?? null;
}

export function displayStatus(crew: CrewMember, assignments: Assignment[]): CrewDisplayStatus {
  if (onboardAssignment(crew.id, assignments)) return "onboard";
  if (plannedAssignment(crew.id, assignments)) return "planned";
  if (crew.status === "inactive") return "inactive";
  return crew.status === "available" ? "available" : "on_leave";
}

/** Gemide geçen gün (katılış gününden bugüne) */
export function daysOnboard(assignment: Assignment): number {
  return assignment.signOnDate ? Math.max(0, -daysUntil(assignment.signOnDate)) : 0;
}

/** İzinde geçen gün (son ayrılıştan bugüne). Hiç görevi yoksa null. */
export function daysOnLeave(crewId: string, assignments: Assignment[]): number | null {
  const last = lastSignOffDate(crewId, assignments);
  return last ? Math.max(0, -daysUntil(last)) : null;
}

/** Şirkette çalışma süresi (ay olarak) */
export function serviceMonths(crew: CrewMember): number {
  const start = new Date(crew.companyJoinDate + "T00:00:00");
  const now = new Date();
  return Math.max(0, (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth()));
}

/** Takvim farkı: tam ay + kalan gün */
export function monthsAndDays(fromIso: string, to: Date = new Date()): { months: number; days: number } {
  const start = new Date(fromIso + "T00:00:00");
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  if (end <= start) return { months: 0, days: 0 };
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  let anchor = new Date(start.getFullYear(), start.getMonth() + months, start.getDate());
  if (anchor > end) {
    months -= 1;
    anchor = new Date(start.getFullYear(), start.getMonth() + months, start.getDate());
  }
  const days = Math.round((end.getTime() - anchor.getTime()) / 86400000);
  return { months, days };
}

/** Yaş (tam yıl) */
export function ageOf(birthDate: string, now: Date = new Date()): number {
  const b = new Date(birthDate + "T00:00:00");
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age;
}

/** Bu ay içinde gemide geçen gün (ayın 1'i veya katılış gününden bugüne, bugün dahil) */
export function daysOnboardThisMonth(assignment: Assignment, now: Date = new Date()): number {
  if (!assignment.signOnDate) return 0;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const signOn = new Date(assignment.signOnDate + "T00:00:00");
  const from = signOn > monthStart ? signOn : monthStart;
  if (from > today) return 0;
  return Math.round((today.getTime() - from.getTime()) / 86400000) + 1;
}

/** Gemide geçen gün kadar hakediş (aylık ücret / 30 × gün) */
export function accruedEarnings(monthlyWage: number, days: number): number {
  return Math.round((monthlyWage / 30) * days);
}

export type ServiceBucket = "lt1" | "1to3" | "3to5" | "gt5";

export function serviceBucket(months: number): ServiceBucket {
  if (months < 12) return "lt1";
  if (months < 36) return "1to3";
  if (months < 60) return "3to5";
  return "gt5";
}

/** Bu görevin yerine planlanmış (rölyef) görev */
export function reliefFor(assignmentId: string, assignments: Assignment[]) {
  return assignments.find((a) => a.status === "planned" && a.relievesAssignmentId === assignmentId);
}

/**
 * Yerine kimse atanmamış ve kontrat bitimine `withinDays` gün (veya daha az) kalmış gemideki personel.
 */
export function reliefNeeded(assignments: Assignment[], withinDays = 15) {
  return assignments
    .filter(
      (a) =>
        a.status === "onboard" &&
        a.plannedSignOffDate &&
        daysUntil(a.plannedSignOffDate) <= withinDays &&
        !reliefFor(a.id, assignments),
    )
    .sort((a, b) => (a.plannedSignOffDate ?? "").localeCompare(b.plannedSignOffDate ?? ""));
}

function overlaps(a: Assignment, b: Assignment) {
  const start = (x: Assignment) => x.signOnDate ?? "9999-12-31";
  const end = (x: Assignment) => x.actualSignOffDate ?? x.plannedSignOffDate ?? "9999-12-31";
  return start(a) <= end(b) && start(b) <= end(a);
}

/**
 * Kaptanın kapsamı: kaptanla aynı gemide, aynı dönemde çalışmış (veya çalışacak) personel.
 */
export function crewSailedWith(masterCrewId: string, assignments: Assignment[]): Set<string> {
  const mine = assignments.filter((a) => a.crewId === masterCrewId && a.status !== "cancelled");
  const ids = new Set<string>([masterCrewId]);
  for (const other of assignments) {
    if (other.status === "cancelled") continue;
    if (mine.some((m) => m.vesselId === other.vesselId && overlaps(m, other))) ids.add(other.crewId);
  }
  return ids;
}

/** Satırdaki uyarılar: açık talep, süresi dolmuş belge, yerine planlanan personel */
export function crewAlerts(
  crewId: string,
  assignment: Assignment | undefined,
  data: { requests: CrewRequest[]; documents: CrewDocument[]; assignments: Assignment[] },
) {
  return {
    openRequests: data.requests.filter((r) => r.crewId === crewId && r.status === "open"),
    expiredDocs: data.documents.filter((d) => d.crewId === crewId && getExpiryLevel(d.expiresAt) === "expired"),
    relief: assignment ? reliefFor(assignment.id, data.assignments) : undefined,
  };
}
