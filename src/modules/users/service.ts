// Hesap yönetimi: ofis personel hesabı açar, geçici şifre verir, sıfırlar.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { CrewMember, Role, User } from "@/domain/types";
import { generateTempPassword, hashPassword, normalizePhone } from "@/lib/sha256";
import { todayIso } from "@/lib/utils";

export interface NewCrewInput {
  firstName: string;
  lastName: string;
  rankId: string;
  birthDate: string;
  phone: string;
  city: string;
}

export interface CreateAccountInput {
  role: Extract<Role, "crew">;
  /** Mevcut personel için hesap */
  crewMemberId?: string;
  /** Ya da havuza yeni personel ekleyip hesap aç */
  newCrew?: NewCrewInput;
  phone: string;
}

export type AccountResult = { ok: true; user: User; tempPassword: string } | { ok: false; error: "phone_taken" | "missing" };

export async function createAccount(input: CreateAccountInput): Promise<AccountResult> {
  const repos = getRepositories();
  const users = await repos.users.list();
  if (users.some((u) => normalizePhone(u.phone) === normalizePhone(input.phone))) return { ok: false, error: "phone_taken" };

  let member: CrewMember | null = null;
  if (input.newCrew) {
    const n = input.newCrew;
    member = await repos.crew.create({
      firstName: n.firstName.trim(),
      lastName: n.lastName.trim(),
      birthDate: n.birthDate,
      nationality: "TR",
      rankId: n.rankId,
      status: "available",
      phone: input.phone.trim(),
      city: n.city.trim(),
      companyJoinDate: todayIso(),
      isRegular: false,
      nextOfKin: { name: "", relation: "spouse", phone: "" },
    });
  } else if (input.crewMemberId) {
    member = await repos.crew.getById(input.crewMemberId);
    if (member && member.phone !== input.phone) await repos.crew.update(member.id, { phone: input.phone.trim() });
  }
  if (!member) return { ok: false, error: "missing" };

  const tempPassword = generateTempPassword();
  const user = await repos.users.create({
    role: input.role,
    fullName: `${member.firstName} ${member.lastName}`,
    phone: input.phone.trim(),
    crewMemberId: member.id,
    mustChangePassword: true,
    active: true,
    createdAt: new Date().toISOString(),
  });
  // Hash kullanıcı kimliğine bağlı olduğundan id oluştuktan sonra yazılır
  await repos.users.update(user.id, { passwordHash: hashPassword(user.id, tempPassword) });
  notifyDataChanged();
  return { ok: true, user, tempPassword };
}

/** Gemi hesabı: kişiye değil gemiye bağlıdır. Giriş geminin telefonu (ör. uydu telefonu) + şifre ile yapılır. */
export async function createVesselAccount(vesselId: string, phone: string): Promise<AccountResult> {
  const repos = getRepositories();
  const users = await repos.users.list();
  if (users.some((u) => normalizePhone(u.phone) === normalizePhone(phone))) return { ok: false, error: "phone_taken" };
  const vessel = await repos.vessels.getById(vesselId);
  if (!vessel) return { ok: false, error: "missing" };
  const tempPassword = generateTempPassword();
  const user = await repos.users.create({
    role: "vessel",
    fullName: vessel.name,
    phone: phone.trim(),
    vesselId,
    mustChangePassword: true,
    active: true,
    createdAt: new Date().toISOString(),
  });
  await repos.users.update(user.id, { passwordHash: hashPassword(user.id, tempPassword) });
  notifyDataChanged();
  return { ok: true, user, tempPassword };
}

export async function resetPassword(userId: string) {
  const tempPassword = generateTempPassword();
  await getRepositories().users.update(userId, { passwordHash: hashPassword(userId, tempPassword), mustChangePassword: true });
  notifyDataChanged();
  return tempPassword;
}

export async function setActive(userId: string, active: boolean) {
  await getRepositories().users.update(userId, { active });
  notifyDataChanged();
}
