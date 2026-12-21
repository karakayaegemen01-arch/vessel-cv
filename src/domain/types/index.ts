// Faz 1 alan tipleri. Faz 2'de formlar için Zod şemaları eklenecek ve bu tipler şemalardan türetilecek.

export type Role = "admin" | "crewing" | "vessel" | "crew";
export type Locale = "tr" | "en";
export type LocalizedText = { tr: string; en: string };

export type Department = "deck" | "engine" | "catering";

export interface Rank {
  id: string;
  code: string;
  name: LocalizedText;
  department: Department;
  sortOrder: number;
  /** Rütbe için şirketin standart aylık ücreti (yeni kontratta öneri) */
  baseWage?: number;
}

export interface User {
  id: string;
  role: Role;
  fullName: string;
  /** Giriş kimliği (telefon + şifre) */
  phone: string;
  email?: string;
  crewMemberId?: string;
  /** Gemi hesabı (rol "vessel") için bağlı gemi. Gemi hesabı bir kişiye değil gemiye aittir. */
  vesselId?: string;
  /** SHA-256(userId:şifre) — demo; Faz 6'da Supabase Auth'a geçer */
  passwordHash?: string;
  /** Ofisin verdiği geçici şifre ile ilk girişte şifre değiştirilmeli */
  mustChangePassword?: boolean;
  active?: boolean;
  createdAt?: string;
  lastLoginAt?: string;
}

export type VesselType = "bulk_carrier" | "chemical_tanker" | "oil_tanker" | "container" | "general_cargo" | "lpg_carrier";

export interface Vessel {
  id: string;
  name: string;
  imoNo: string;
  flag: string;
  type: VesselType;
  dwt: number;
  builtYear: number;
  superintendentId: string;
  /** Gemi görseli (public/ altındaki yol). Faz 2'de gerçek fotoğraf yüklenebilecek. */
  imageUrl: string;
  /** Kontrat (Annex-1 Madde 2) için tescil bilgileri */
  grossTonnage?: number;
  /** Bağlama / sicil limanı */
  portOfRegistry?: string;
  registryNo?: string;
  callSign?: string;
  mmsi?: string;
  classSociety?: string;
  /** Filodan çıkarıldı (geçmiş kayıtlar için saklanır, listelerde görünmez) */
  archived?: boolean;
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
  /** Şirkette ilk işe başlama tarihi (bizde çalışma süresi buradan hesaplanır) */
  companyJoinDate: string;
  /** Düzenli (sürekli çalışan) personel mi */
  isRegular: boolean;
  /** Acil durumda ulaşılacak yakını */
  nextOfKin: NextOfKin;
  /** Profil fotoğrafı (yoksa baş harfler gösterilir) */
  photoUrl?: string;
  address?: Address;
  bank?: BankAccount;
  allotment?: Allotment;
  /** Gemide nakit avans için hesap (Annex-1 Madde 1-j) */
  advanceAccount?: BankAccount;
  /** Kontratta istenen kimlik bilgileri */
  identity?: CrewIdentity;
}

/** Kontrat ve Annex-1'de istenen ek kimlik bilgileri */
export interface CrewIdentity {
  fatherName?: string;
  birthPlace?: string;
  /** T.C. Kimlik No */
  nationalId?: string;
  /** SGK sicil numarası */
  sgkNo?: string;
  homePhone?: string;
  /** Gemiadamı sicil limanı ve numarası */
  registryPort?: string;
  registryNo?: string;
  /** Yurda iade (repatriation) yeri */
  repatriationPlace?: string;
}

export interface Address {
  line: string;
  district: string;
  city: string;
  postalCode: string;
}

export interface BankAccount {
  bankName: string;
  accountHolder: string;
  iban: string;
  currency: "USD" | "EUR" | "TRY";
  branch?: string;
  accountNo?: string;
}

/** Maaşın bir kısmının aileye gönderilmesi */
export interface Allotment {
  recipientName: string;
  relation: NextOfKin["relation"];
  bankName: string;
  iban: string;
  /** Aylık temel ücretin yüzdesi */
  percent: number;
}

/** Başka şirketlerdeki önceki deniz hizmeti (bizdeki görevler Assignment'tan gelir) */
export interface SeaServiceRecord {
  id: string;
  crewId: string;
  company: string;
  vesselName: string;
  vesselType: string;
  rankId: string;
  signOn: string;
  signOff: string;
}

export type ExpenseCategory = "hotel" | "transfer" | "visa" | "meal" | "baggage" | "other";

export type ExpenseStatus = "pending" | "approved" | "partial" | "rejected";

export interface TravelExpense {
  id: string;
  crewId: string;
  assignmentId?: string;
  category: ExpenseCategory;
  date: string;
  amount: number;
  currency: "USD" | "EUR" | "TRY";
  note?: string;
  /** Fiş/fatura fotoğrafı veya PDF'i. Yoksa elle girilmiştir. */
  receipt?: AttachedFile;
  /** Eski alan: yalnızca dosya adı */
  receiptName?: string;
  /** Masrafı giren kişi (kaptan veya personelin kendisi) */
  submittedByUserId?: string;
  submittedByName?: string;
  /** Masrafı giren kişinin personel kaydı (kendi masrafını mı girdi, kaptan mı girdi ayrımı için) */
  submittedByCrewId?: string;
  status: ExpenseStatus;
  approvedAmount?: number;
  approvedCurrency?: "USD" | "EUR" | "TRY";
  reviewNote?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  /** Onaylanınca maaşa eklenen kalem */
  payrollItemId?: string;
  createdAt: string;
}

/** Bordro ek kalemleri: eklemeler (yol masrafı, ikramiye, ek mesai, diğer) ve kesintiler (gemide nakit avans, kesinti) */
export type PayrollItemType = "travel_expense" | "bonus" | "overtime" | "other" | "advance" | "slopchest" | "deduction";
export const PAYROLL_DEDUCTION_TYPES: PayrollItemType[] = ["advance", "slopchest", "deduction"];

/** Maaş hesabına eklenecek kalemler (onaylı masraflar otomatik, diğerleri ofis tarafından girilir) */
export interface PayrollItem {
  id: string;
  crewId: string;
  type: PayrollItemType;
  /** YYYY-MM: hangi ayın maaşına eklenecek */
  period: string;
  amount: number;
  currency: "USD" | "EUR" | "TRY";
  description: string;
  sourceExpenseId?: string;
  createdBy?: string;
  /** Gemi hesabının girdiği avans / slopchest kaydı */
  createdByUserId?: string;
  vesselId?: string;
  /** Avansın verildiği / slopchest alışverişinin yapıldığı gün */
  date?: string;
  createdAt: string;
}

export type PaymentStatus = "scheduled" | "paid" | "failed";

export interface PayslipLine {
  kind: "earning" | "addition" | "deduction";
  /** Çeviri anahtarı (payroll.line.*) veya serbest açıklama */
  code: string;
  label?: string;
  amount: number;
  currency: "USD" | "EUR" | "TRY";
  payrollItemId?: string;
}

/** Aylık bordro (yayınlanınca dondurulur; personel yalnızca yayınlananları görür) */
export interface Payslip {
  id: string;
  crewId: string;
  /** YYYY-MM */
  period: string;
  vesselId: string;
  rankId: string;
  contractId?: string;
  currency: "USD" | "EUR";
  monthlyWage: number;
  /** Bordroya giren gemi günü (tam ay = 30) */
  days: number;
  signOn: string;
  signOff: string;
  lines: PayslipLine[];
  gross: number;
  deductions: number;
  net: number;
  /** Kontrat para biriminden farklı kalemler (ör. EUR yol masrafı) ayrıca ödenir */
  otherCurrency: { currency: "USD" | "EUR" | "TRY"; amount: number }[];
  allotment?: {
    recipientName: string;
    bankName: string;
    iban: string;
    percent: number;
    amount: number;
    status: PaymentStatus;
    paidAt?: string;
    reference?: string;
    note?: string;
  };
  /** Personelin kendi hesabına gönderilecek kısım */
  toCrew: { amount: number; bankName?: string; iban?: string; status: PaymentStatus; paidAt?: string; reference?: string; note?: string };
  /** Şirketin kendi bordro dosyası (isteğe bağlı) */
  file?: AttachedFile;
  publishedAt: string;
  publishedBy: string;
  /** "Maaşımda eksik olmadığını teyit ederim": personelin kendisi ya da ofis personel adına */
  crewConfirm?: { at: string; by: "crew" | "office"; byName: string };
}

export type AppraisalCriterion = "knowledge" | "performance" | "safety" | "teamwork" | "leadership" | "discipline" | "communication" | "adaptability";
export type AppraisalReason = "sign_off" | "periodic" | "promotion" | "special";
export type AppraisalRecommendation = "promote" | "re_employ" | "not_recommended";

/** Performans değerlendirmesi (gemi hesabı veya ofis doldurur; personel okuyup görüşünü ekler) */
export interface Appraisal {
  id: string;
  crewId: string;
  vesselId: string;
  rankId: string;
  assignmentId?: string;
  reason: AppraisalReason;
  periodFrom: string;
  periodTo: string;
  /** 1-5; 0 = uygulanamaz */
  scores: Record<AppraisalCriterion, number>;
  overall: number;
  recommendation: AppraisalRecommendation;
  strengths?: string;
  improvements?: string;
  training?: string;
  evaluatorName: string;
  evaluatorRole: "master" | "office";
  createdByUserId: string;
  createdAt: string;
  crewAck?: { at: string; comment?: string };
  officeNote?: { note: string; by: string; at: string };
}

export type IsmPeriod = "weekly" | "monthly" | "quarterly" | "voyage";
export type IsmStatus = "pending" | "submitted" | "reviewed";

/** Gemiden ofise düzenli gönderilen ISM/SMS formları */
export interface IsmDocument {
  id: string;
  vesselId: string;
  code: string;
  title: LocalizedText;
  period: IsmPeriod;
  dueDate: string;
  status: IsmStatus;
  submittedAt?: string;
  submittedBy?: string;
  fileName?: string;
  file?: AttachedFile;
  note?: string;
  reviewedAt?: string;
  /** Ofisin geri gönderme gerekçesi */
  returnNote?: string;
}

/** Kontrat dosyası (imzalı PDF/görsel) */
export interface AttachedFile {
  name: string;
  /** Tarayıcı dosya deposundaki (IndexedDB) kimlik */
  fileId?: string;
  mimeType?: string;
  size?: number;
  /** Eski küçük dosyalar (geriye uyumluluk) */
  dataUrl?: string;
}

export interface NextOfKin {
  name: string;
  relation: "spouse" | "mother" | "father" | "sibling";
  phone: string;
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
  /** Gerçekleşen ayrılış tarihi (tamamlanan görevler için) */
  actualSignOffDate: string | null;
  contractId: string | null;
  /** Planlanan görev, gemideki hangi personelin yerine (rölyef) */
  relievesAssignmentId?: string;
  /** Ofisin planladığı ayrılışın sebebi */
  signOffReason?: SignOffReason;
  signOffNote?: string;
}

export type SignOffReason = "contract_end" | "personal" | "medical" | "company" | "disciplinary" | "other";

export interface Contract {
  id: string;
  crewId: string;
  vesselId: string;
  rankId: string;
  startDate: string;
  endDate: string;
  durationMonths: number;
  /** Aylık toplam ödenecek ücret (her şey dahil) */
  basicWage: number;
  /** Taban ücret (Basic wage, 48 saat/hafta). Fazla mesai, izin ücreti ve izin istihkakı bundan hesaplanır; kalan kısım şirket ikramiyesidir. */
  baseWage?: number;
  currency: "USD" | "EUR";
  status: "draft" | "active" | "ended";
  /** Eski tek dosya alanı (Faz 2 ilk sürüm) */
  signedFile?: AttachedFile;
  /** Çift taraflı imza: ofis imzalar → gemiye gider → personel imzalı döner */
  signing?: ContractSigning;
  /** Bu kontrat bir uzatma ise asıl kontrat */
  extendsContractId?: string;
  /** Bu kontrat uzatıldıysa yeni kontrat */
  extendedByContractId?: string;
  createdAt?: string;
}

export interface ContractSigning {
  officeFile?: AttachedFile;
  officeSignedAt?: string;
  officeSignedBy?: string;
  crewFile?: AttachedFile;
  crewSignedAt?: string;
  crewUploadedBy?: string;
}

/** preparing: ofis imzası yok · at_vessel: gemide personel imzası bekleniyor · valid: iki imza tamam */
export type SigningStatus = "preparing" | "at_vessel" | "valid";

export type DocumentTypeCode = "passport" | "seamans_book" | "stcw" | "coc" | "medical" | "residence";

/** Sertifika sayılan belge tipleri (STCW eğitimleri, yeterlik belgeleri) */
export const CERTIFICATE_TYPES: DocumentTypeCode[] = ["stcw", "coc"];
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
  /** Taranmış belge (görsel/PDF). Yoksa demo tarama gösterilir. */
  scanUrl?: string;
  /** Personelin yüklediği dosya (Faz 3) */
  file?: AttachedFile;
  /** Personelin yükleme zamanı ve yükleyen */
  submittedAt?: string;
  submittedByUserId?: string;
  /** Yenileme ise yerine geçeceği belge: onaylanınca eski kaydın üzerine yazılır */
  replacesDocumentId?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  /** Ret gerekçesi */
  reviewNote?: string;
  /** Belgeden otomatik okunan bilgiler (Faz 3/4). Onayda identity alanları personelin profiline işlenir. */
  extracted?: DocumentExtraction;
}

/** Belge okuyucunun sonucu */
export interface DocumentExtraction {
  /** ai: yapay zekâ · mrz: pasaport alt satırları · text: PDF metni / fotoğraf OCR */
  source: "ai" | "mrz" | "text";
  person?: { surname?: string; givenNames?: string; birthDate?: string; nationality?: string; sex?: string };
  identity?: Partial<Pick<CrewIdentity, "nationalId" | "birthPlace" | "fatherName" | "registryPort" | "registryNo">>;
  /** Güveni düşük alanlar */
  low: string[];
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
  price?: number;
  currency?: "USD" | "EUR" | "TRY";
  file?: AttachedFile;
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
  /** Boşsa tüm filo; doluysa yalnızca bu gemilerdeki (gemide veya katılacak) personel */
  vesselIds?: string[];
  authorName?: string;
  /** Okuyan kullanıcılar: userId → okunma zamanı */
  reads?: Record<string, string>;
}

/** QMS dokümanı: personelin "Okudum, onaylıyorum" demesi gereken prosedür / form / sirküler */
export interface QmsDocument {
  id: string;
  code: string;
  title: string;
  revision: string;
  summary: string;
  file?: AttachedFile;
  publishedAt: string;
  publishedBy?: string;
  /** Boşsa tüm filo */
  vesselIds?: string[];
  /** Onaylayan kullanıcılar: userId → onay zamanı */
  acks: Record<string, string>;
  archived?: boolean;
}

/** Personel ile ofis arasındaki yazışma (her personel için tek konuşma) */
export interface Message {
  id: string;
  /** Konuşmanın sahibi: personel id'si, gemi hesabı için gemi id'si (örn. "v-anadolu") */
  crewId: string;
  fromUserId: string;
  fromName: string;
  /** true: ofisten personele · false: personelden ofise */
  fromOffice: boolean;
  body: string;
  file?: AttachedFile;
  createdAt: string;
  readAt: string | null;
  /** Çevrimdışıyken yazıldı, bağlantı gelince gönderilecek */
  queued?: boolean;
}

export type ComplaintCategory = "safety" | "harassment" | "food" | "work_hours" | "management" | "other";
export type ComplaintStatus = "new" | "reviewing" | "closed";

/**
 * Anonim şikayet: gönderenin adı, hesabı, personel kaydı veya gemisi saklanmaz.
 * Yalnızca tek yönlü bir sahip anahtarı (ownerKey = SHA-256) tutulur; böylece gönderen "Şikayetlerim"de kendi şikayetini görür.
 * Ofis ekranları bu anahtarı hiç kullanmaz; Faz 6'da veritabanı kuralı (RLS) ofisin bu sütunu okumasını da engeller.
 */
export interface Complaint {
  id: string;
  /** Şikayet numarası (ofisin referansı) */
  trackingCode: string;
  ownerKey?: string;
  category: ComplaintCategory;
  subject: string;
  body: string;
  createdAt: string;
  status: ComplaintStatus;
  replies: { fromOffice: boolean; body: string; createdAt: string }[];
}

/** sign_off/sign_on: mürettebatın kendi talebi · master_change: kaptanın bir personel için ayrılış/değişim talebi */
export type RequestType = "sign_off" | "sign_on" | "master_change" | "other";

export type MasterRequestReason = "contract_end" | "crew_request" | "incompetent" | "medical" | "disciplinary" | "other";
export type RequestStatus = "open" | "approved" | "rejected";

export interface CrewRequest {
  id: string;
  crewId: string;
  type: RequestType;
  /** Sign-off için istenen ayrılış tarihi, sign-on için müsaitlik tarihi */
  requestedDate: string;
  note: string;
  status: RequestStatus;
  createdAt: string;
  responseNote?: string;
  /** Talebi oluşturan kullanıcı (kaptan talebinde kaptan) */
  requestedByUserId?: string;
  masterReason?: MasterRequestReason;
  respondedAt?: string;
  respondedBy?: string;
  /** Çevrimdışıyken oluşturuldu, bağlantı gelince gönderilecek */
  queued?: boolean;
}

export type NotificationType = "document" | "flight" | "request" | "announcement" | "contract" | "message" | "qms" | "complaint" | "payroll" | "appraisal";

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: LocalizedText;
  body: LocalizedText;
  createdAt: string;
  readAt: string | null;
  link?: string;
}
