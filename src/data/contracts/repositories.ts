// Repository arayüzleri: UI ve modüller yalnızca bu arayüzleri bilir.
// Faz 1-5: data/mock uygulamaları · Faz 6: data/supabase uygulamaları.
import type {
  Announcement,
  Assignment,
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
  /** Demo verisini ilk haline döndürür (yalnızca mock) */
  resetDemoData(): Promise<void>;
}
