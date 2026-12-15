// Faz 3 iletişim modülleri için ortak yardımcılar: bildirim gönderme ve hedef kitle (gemi bazlı) hesabı.
import { getRepositories } from "@/data/provider";
import type { Assignment, LocalizedText, NotificationType, User } from "@/domain/types";

/** Ofis kullanıcıları: Admin ve Crewing (aktif hesaplar) */
export function officeUsers(users: User[]) {
  return users.filter((u) => (u.role === "admin" || u.role === "crewing") && u.active !== false);
}

/** Bir personelin giriş hesabı (mürettebat hesabı öncelikli) */
export function userOfCrew(users: User[], crewId: string) {
  return users.find((u) => u.crewMemberId === crewId && u.role === "crew") ?? users.find((u) => u.crewMemberId === crewId);
}

/** Kullanıcının bağlı olduğu gemi: gemideki ya da katılacağı gemi (gemi hesabında hesabın gemisi) */
export function vesselOfUser(user: User, assignments: Assignment[]): string | null {
  if (!user.crewMemberId) return user.vesselId ?? null;
  const a =
    assignments.find((x) => x.crewId === user.crewMemberId && x.status === "onboard") ??
    assignments.find((x) => x.crewId === user.crewMemberId && x.status === "planned");
  return a?.vesselId ?? user.vesselId ?? null;
}

/** Hedef gemiler boşsa tüm filo. Personel hesapları (mürettebat + gemi hesapları) içinden kitlede olanlar. */
export function audienceUsers(users: User[], assignments: Assignment[], vesselIds?: string[]) {
  return users.filter((u) => {
    if (u.active === false || !(u.role === "crew" || u.role === "vessel")) return false;
    if (!vesselIds || vesselIds.length === 0) return true;
    const v = vesselOfUser(u, assignments);
    return !!v && vesselIds.includes(v);
  });
}

/** Kullanıcı bu içeriğin hedef kitlesinde mi */
export function isInAudience(user: User, assignments: Assignment[], vesselIds?: string[]) {
  if (!vesselIds || vesselIds.length === 0) return true;
  const v = vesselOfUser(user, assignments);
  return !!v && vesselIds.includes(v);
}

export async function notifyUsers(userIds: string[], type: NotificationType, title: LocalizedText, body: LocalizedText, link?: string) {
  const repos = getRepositories();
  for (const userId of [...new Set(userIds)]) {
    await repos.notifications.create({ userId, type, title, body, link });
  }
}
