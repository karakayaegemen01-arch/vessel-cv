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
  Rank,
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
}

export interface ICrewRepository {
  list(filter?: CrewFilter): Promise<CrewMember[]>;
  getById(id: string): Promise<CrewMember | null>;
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
}

export interface IDocumentRepository {
  list(filter?: { crewId?: string }): Promise<CrewDocument[]>;
}

export interface ITravelRepository {
  listTickets(filter?: { crewId?: string }): Promise<FlightTicket[]>;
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
  announcements: IAnnouncementRepository;
  requests: IRequestRepository;
  notifications: INotificationRepository;
  /** Demo verisini ilk haline döndürür (yalnızca mock) */
  resetDemoData(): Promise<void>;
}
