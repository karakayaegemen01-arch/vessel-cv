// Faz 1 alan tipleri. Faz 2'de formlar için Zod şemaları eklenecek ve bu tipler şemalardan türetilecek.

export type Role = "admin" | "crewing" | "master" | "crew";
export type Locale = "tr" | "en";
export type LocalizedText = { tr: string; en: string };

export type Department = "deck" | "engine" | "catering";

export interface Rank {
  id: string;
  code: string;
  name: LocalizedText;
  department: Department;
  sortOrder: number;
}

export interface User {
  id: string;
  role: Role;
  fullName: string;
  /** Giriş kimliği (telefon + şifre) */
  phone: string;
  email?: string;
  crewMemberId?: string;
  vesselId?: string; // Master rolü için bağlı gemi
}

export type VesselType = "bulk_carrier" | "chemical_tanker" | "container";

export interface Vessel {
  id: string;
  name: string;
  imoNo: string;
  flag: string;
  type: VesselType;
  dwt: number;
  builtYear: number;
  superintendentId: string;
}

export interface SafeManningRequirement {
  vesselId: string;
  rankId: string;
  requiredCount: number;
}

export type CrewStatus = "onboard" | "on_leave" | "available" | "inactive";

export interface CrewMember {
  id: string;
  crewNo: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  nationality: string;
  rankId: string;
  status: CrewStatus;
  phone: string;
  email?: string;
  city: string;
}

export type AssignmentStatus = "planned" | "onboard" | "completed" | "cancelled";

export interface Assignment {
  id: string;
  crewId: string;
  vesselId: string;
  rankId: string;
  status: AssignmentStatus;
  signOnDate: string | null;
  signOnPort: string | null;
  plannedSignOffDate: string | null;
  signOffPort: string | null;
  contractId: string | null;
}

export interface Contract {
  id: string;
  crewId: string;
  vesselId: string;
  rankId: string;
  startDate: string;
  endDate: string;
  durationMonths: number;
  basicWage: number;
  currency: "USD" | "EUR";
  status: "draft" | "active" | "ended";
}

export type DocumentTypeCode = "passport" | "seamans_book" | "stcw" | "medical" | "residence";
export type DocumentStatus = "pending_review" | "approved" | "rejected" | "expired";

export interface CrewDocument {
  id: string;
  crewId: string;
  type: DocumentTypeCode;
  title: string; // örn. "STCW A-VI/1 Basic Safety Training"
  documentNo: string;
  issuedAt: string;
  expiresAt: string | null;
  issuingAuthority: string;
  status: DocumentStatus;
}

export interface FlightTicket {
  id: string;
  crewId: string;
  assignmentId: string;
  direction: "joining" | "leaving";
  pnr: string;
  airline: string;
  flightNo: string;
  fromAirport: string;
  toAirport: string;
  departureAt: string; // ISO tarih-saat
  arrivalAt: string;
}

export interface Contact {
  id: string;
  type: "agent" | "superintendent";
  name: string;
  company: string;
  phone: string;
  email: string;
  port?: string;
}

export interface Announcement {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  publishedAt: string;
  pinned: boolean;
}
