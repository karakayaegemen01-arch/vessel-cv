import type { Assignment, User } from "@/domain/types";

/** Kaptanın şu an görevde olduğu gemi. Gemide değilse null (crew list'e erişemez). */
export function masterOnboardVesselId(user: User | null, assignments: Assignment[]): string | null {
  if (!user?.crewMemberId) return null;
  return assignments.find((a) => a.crewId === user.crewMemberId && a.status === "onboard")?.vesselId ?? null;
}
