// Repository arayüzleri: UI ve modüller yalnızca bu arayüzleri bilir.
// Faz 1-5: data/mock uygulamaları · Faz 6: data/supabase uygulamaları.
import type {
  Announcement,
  AppNotification,
  Assignment,
  CrewRequest,
  Contact,
  Contract,
  CrewDocument,
  CrewMember,
  FlightTicket,
  IsmDocument,
  PayrollItem,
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
  list(): Promise<Vessel[]>;
  getById(id: string): Promise<Vessel | null>;
  listSafeManning(vesselId?: string): Promise<SafeManningRequirement[]>;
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
  list(filter?: { crewId?: string }): Promise<CrewDocument[]>;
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
}

export interface IIsmRepository {
  list(filter?: { vesselId?: string }): Promise<IsmDocument[]>;
  create(doc: Omit<IsmDocument, "id">): Promise<IsmDocument>;
  update(id: string, patch: Partial<Omit<IsmDocument, "id">>): Promise<IsmDocument>;
}

export interface IAnnouncementRepository {
  list(): Promise<Announcement[]>;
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
  announcements: IAnnouncementRepository;
  requests: IRequestRepository;
  notifications: INotificationRepository;
  /** Demo verisini ilk haline döndürür (yalnızca mock) */
  resetDemoData(): Promise<void>;
}
