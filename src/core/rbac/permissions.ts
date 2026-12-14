// Rol bazlı yetki matrisi (RBAC). Faz 6'da Supabase RLS politikalarına birebir çevrilecek.
import type { Role } from "@/domain/types";

export type Permission =
  | "dashboard.view"
  | "crew.view"
  | "crew.sensitive" // maaş, telefon, yakını bilgileri
  | "crewchange.plan" // ayrılış planlama, rölyef atama
  | "crewchange.request" // kaptanın ayrılış/değişim talebi
  | "crew.contact" // personel ve yakını telefonları
  | "fleet.view"
  | "contracts.view"
  | "contracts.manage"
  | "contracts.sign" // personel imzalı kontratı yükleme: yalnızca kaptan ve personelin kendisi (ofis değil)
  | "expenses.submit" // masraf girme (kaptan, mürettebat)
  | "expenses.approve"
  | "travel.manage"
  | "ism.manage"
  | "documents.approve"
  | "payroll.manage"
  | "appraisals.write"
  | "qms.manage"
  | "qms.view" // QMS dokümanlarını görme (kaptan: okuyup onaylama)
  | "announcements.manage"
  | "requests.manage"
  | "inbox.use"
  | "complaints.read"
  | "reports.export"
  | "users.manage"
  | "vessels.manage" // filo gemileri: ekleme / çıkarma, kadro (yalnızca Admin)
  | "portal.use";

const MATRIX: Record<Role, Permission[] | "*"> = {
  admin: "*",
  crewing: [
    "dashboard.view",
    "crew.view",
    "crew.sensitive",
    "crew.contact",
    "crewchange.plan",
    "fleet.view",
    "contracts.view",
    "contracts.manage",
    "expenses.approve",
    "travel.manage",
    "ism.manage",
    "documents.approve",
    "qms.manage",
    "qms.view",
    "announcements.manage",
    "requests.manage",
    "inbox.use",
    "reports.export",
  ],
  // Master yalnızca kendi gemisinin verisini görür (kapsam servis katmanında uygulanır)
  master: [
    "contracts.view",
    "contracts.sign",
    "expenses.submit",
    "dashboard.view",
    "crew.view",
    "fleet.view",
    "crew.sensitive",
    "crew.contact",
    "crewchange.request",
    "ism.manage",
    "appraisals.write",
    "qms.view",
    "inbox.use",
  ],
  crew: ["portal.use", "expenses.submit", "contracts.sign"],
};

export function can(role: Role, permission: Permission): boolean {
  const granted = MATRIX[role];
  if (granted === "*")
    return permission !== "portal.use" && permission !== "crewchange.request" && permission !== "expenses.submit" && permission !== "contracts.sign";
  return granted.includes(permission);
}

/** Ofis panelini kullanabilen roller */
export function isOfficeRole(role: Role) {
  return role !== "crew";
}

export function homePathFor(role: Role) {
  return isOfficeRole(role) ? "/office/dashboard" : "/portal/home";
}
