// Repository arayüzleri: UI ve modüller yalnızca bu arayüzleri bilir.
// Faz 1-5: data/mock uygulamaları · Faz 6: data/supabase uygulamaları.
import type {
  Announcement,
  AppNotification,
  Assignment,
  CrewRequest,
  Complaint,
  Contact,
  Contract,
  CrewDocument,
  CrewMember,
  FlightTicket,
  IsmDocument,
  Message,
  PayrollItem,
  Payslip,
  Appraisal,
  QmsDocument,
  Rank,
  SeaServiceRecord,
  TravelExpense,
  SafeManningRequirement,
  User,
  Vessel,
} from "@/domain/types";

export interface CrewFilter {
  vesselId?: string;
  status?: CrewMember["status"];
}

export interface IUserRepository {
  list(): Promise<User[]>;
  getById(id: string): Promise<User | null>;
  create(user: Omit<User, "id">): Promise<User>;
  update(id: string, patch: Partial<Omit<User, "id">>): Promise<User>;
}

export interface ICrewRepository {
  list(filter?: CrewFilter): Promise<CrewMember[]>;
  getById(id: string): Promise<CrewMember | null>;
  create(member: Omit<CrewMember, "id" | "crewNo">): Promise<CrewMember>;
  update(id: string, patch: Partial<Omit<CrewMember, "id">>): Promise<CrewMember>;
  listSeaService(crewId?: string): Promise<SeaServiceRecord[]>;
  addSeaService(record: Omit<SeaServiceRecord, "id">): Promise<SeaServiceRecord>;
  removeSeaService(id: string): Promise<void>;
}

export interface IVesselRepository {
  /** Varsayılan: filodaki gemiler. includeArchived ile filodan çıkarılanlar da (geçmiş kayıtlar için) */
  list(filter?: { includeArchived?: boolean }): Promise<Vessel[]>;
  getById(id: string): Promise<Vessel | null>;
  create(vessel: Omit<Vessel, "id">): Promise<Vessel>;
  update(id: string, patch: Partial<Omit<Vessel, "id">>): Promise<Vessel>;
  remove(id: string): Promise<void>;
  listSafeManning(vesselId?: string): Promise<SafeManningRequirement[]>;
  /** Geminin kadrosunu (rütbe başına gerekli kişi sayısı) tamamen değiştirir */
  setSafeManning(vesselId: string, rows: { rankId: string; requiredCount: number }[]): Promise<void>;
}

export interface IReferenceRepository {
  listRanks(): Promise<Rank[]>;
  listContacts(): Promise<Contact[]>;
}

export interface IAssignmentRepository {
  list(filter?: { crewId?: string; vesselId?: string }): Promise<Assignment[]>;
  create(assignment: Omit<Assignment, "id">): Promise<Assignment>;
  update(id: string, patch: Partial<Omit<Assignment, "id">>): Promise<Assignment>;
}

export interface IContractRepository {
  list(filter?: { crewId?: string; vesselId?: string }): Promise<Contract[]>;
  create(contract: Omit<Contract, "id">): Promise<Contract>;
  update(id: string, patch: Partial<Omit<Contract, "id">>): Promise<Contract>;
}

export interface IDocumentRepository {
  /**
   * Varsayılan: yalnızca geçerli belgeler (onaylı / süresi dolmuş). Onay bekleyen ve reddedilenler
   * profil ve radarlara girmez; onları görmek için includePending kullanılır (Belge Onay Merkezi, Belgelerim).
   */
  list(filter?: { crewId?: string; includePending?: boolean }): Promise<CrewDocument[]>;
  create(doc: Omit<CrewDocument, "id">): Promise<CrewDocument>;
  update(id: string, patch: Partial<Omit<CrewDocument, "id">>): Promise<CrewDocument>;
  remove(id: string): Promise<void>;
}

export interface ITravelRepository {
  listTickets(filter?: { crewId?: string }): Promise<FlightTicket[]>;
  createTicket(ticket: Omit<FlightTicket, "id">): Promise<FlightTicket>;
  removeTicket(id: string): Promise<void>;
  listExpenses(filter?: { crewId?: string }): Promise<TravelExpense[]>;
  createExpense(expense: Omit<TravelExpense, "id" | "createdAt">): Promise<TravelExpense>;
  updateExpense(id: string, patch: Partial<Omit<TravelExpense, "id">>): Promise<TravelExpense>;
  removeExpense(id: string): Promise<void>;
}

export interface IPayrollRepository {
  listItems(filter?: { crewId?: string; period?: string }): Promise<PayrollItem[]>;
  createItem(item: Omit<PayrollItem, "id" | "createdAt">): Promise<PayrollItem>;
  removeItem(id: string): Promise<void>;
  listPayslips(filter?: { crewId?: string; period?: string }): Promise<Payslip[]>;
  createPayslip(slip: Omit<Payslip, "id">): Promise<Payslip>;
  updatePayslip(id: string, patch: Partial<Omit<Payslip, "id">>): Promise<Payslip>;
  removePayslip(id: string): Promise<void>;
}

export interface IAppraisalRepository {
  list(filter?: { crewId?: string; vesselId?: string }): Promise<Appraisal[]>;
  create(a: Omit<Appraisal, "id" | "createdAt">): Promise<Appraisal>;
  update(id: string, patch: Partial<Omit<Appraisal, "id">>): Promise<Appraisal>;
}

/** Çevrimdışıyken yazılan mesaj ve talepler (bağlantı gelince gönderilir) */
export interface IOutboxRepository {
  pendingCount(): Promise<number>;
  /** Bekleyenleri gönderir, gönderilen sayısını döner */
  flush(): Promise<number>;
}

export interface IIsmRepository {
  list(filter?: { vesselId?: string }): Promise<IsmDocument[]>;
  create(doc: Omit<IsmDocument, "id">): Promise<IsmDocument>;
  update(id: string, patch: Partial<Omit<IsmDocument, "id">>): Promise<IsmDocument>;
}

export interface IAnnouncementRepository {
  list(): Promise<Announcement[]>;
  create(a: Omit<Announcement, "id">): Promise<Announcement>;
  update(id: string, patch: Partial<Omit<Announcement, "id">>): Promise<Announcement>;
  remove(id: string): Promise<void>;
  markRead(id: string, userId: string): Promise<void>;
}

export interface IQmsRepository {
  list(): Promise<QmsDocument[]>;
  create(doc: Omit<QmsDocument, "id">): Promise<QmsDocument>;
  update(id: string, patch: Partial<Omit<QmsDocument, "id">>): Promise<QmsDocument>;
  acknowledge(id: string, userId: string): Promise<void>;
}

export interface IMessageRepository {
  list(filter?: { crewId?: string }): Promise<Message[]>;
  create(m: Omit<Message, "id" | "createdAt" | "readAt">): Promise<Message>;
  /** Konuşmadaki karşı tarafın mesajlarını okundu yapar */
  markRead(crewId: string, readerIsOffice: boolean): Promise<void>;
}

export interface IComplaintRepository {
  list(): Promise<Complaint[]>;
  findByCode(code: string): Promise<Complaint | null>;
  /** Gönderenin kendi şikayetleri (yalnızca portalda, kendi anahtarıyla) */
  listMine(ownerKey: string): Promise<Complaint[]>;
  create(c: Omit<Complaint, "id" | "createdAt" | "status" | "replies" | "trackingCode">): Promise<Complaint>;
  update(id: string, patch: Partial<Omit<Complaint, "id">>): Promise<Complaint>;
}

export interface IRequestRepository {
  list(filter?: { crewId?: string; status?: CrewRequest["status"] }): Promise<CrewRequest[]>;
  update(id: string, patch: Partial<Omit<CrewRequest, "id">>): Promise<void>;
  create(request: Omit<CrewRequest, "id" | "createdAt" | "status">): Promise<CrewRequest>;
}

export interface INotificationRepository {
  listForUser(userId: string): Promise<AppNotification[]>;
  markRead(id: string): Promise<void>;
  markAllRead(userId: string): Promise<void>;
  create(notification: Omit<AppNotification, "id" | "createdAt" | "readAt">): Promise<void>;
}

export interface Repositories {
  users: IUserRepository;
  crew: ICrewRepository;
  vessels: IVesselRepository;
  reference: IReferenceRepository;
  assignments: IAssignmentRepository;
  contracts: IContractRepository;
  documents: IDocumentRepository;
  travel: ITravelRepository;
  ism: IIsmRepository;
  payroll: IPayrollRepository;
  appraisals: IAppraisalRepository;
  outbox: IOutboxRepository;
  announcements: IAnnouncementRepository;
  qms: IQmsRepository;
  messages: IMessageRepository;
  complaints: IComplaintRepository;
  requests: IRequestRepository;
  notifications: INotificationRepository;
  /** Demo verisini ilk haline döndürür (yalnızca mock) */
  resetDemoData(): Promise<void>;
}
