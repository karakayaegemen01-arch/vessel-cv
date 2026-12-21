// Gerçekçi denizcilik demo verisi. Tarihler bugüne göre hesaplanır,
// böylece 90/60/30 gün radarı her zaman anlamlı sonuç verir.
import type {
  Announcement,
  AppNotification,
  Assignment,
  CrewRequest,
  NextOfKin,
  Contact,
  Contract,
  CrewDocument,
  CrewMember,
  DocumentTypeCode,
  FlightTicket,
  Rank,
  SafeManningRequirement,
  IsmDocument,
  Message,
  PayrollItem,
  Payslip,
  Appraisal,
  AppraisalCriterion,
  QmsDocument,
  Complaint,
  SeaServiceRecord,
  TravelExpense,
  User,
  Vessel,
} from "@/domain/types";
import { hashPassword, sha256 } from "@/lib/sha256";
import { computePeriod, currentPeriod, shiftPeriod } from "@/domain/rules/payroll";

export interface SeedData {
  users: User[];
  ranks: Rank[];
  vessels: Vessel[];
  safeManning: SafeManningRequirement[];
  crew: CrewMember[];
  assignments: Assignment[];
  contracts: Contract[];
  documents: CrewDocument[];
  tickets: FlightTicket[];
  contacts: Contact[];
  announcements: Announcement[];
  requests: CrewRequest[];
  notifications: AppNotification[];
  seaService: SeaServiceRecord[];
  expenses: TravelExpense[];
  ism: IsmDocument[];
  payrollItems: PayrollItem[];
  payslips: Payslip[];
  appraisals: Appraisal[];
  qms: QmsDocument[];
  messages: Message[];
  complaints: Complaint[];
}

function day(offset: number) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function dateTime(offset: number, time: string) {
  return `${day(offset)}T${time}:00`;
}

const ranks: Rank[] = [
  { id: "r-mstr", code: "MSTR", name: { tr: "Kaptan", en: "Master" }, department: "deck", sortOrder: 1 },
  { id: "r-co", code: "C/O", name: { tr: "Birinci Zabit", en: "Chief Officer" }, department: "deck", sortOrder: 2 },
  { id: "r-2o", code: "2/O", name: { tr: "İkinci Zabit", en: "Second Officer" }, department: "deck", sortOrder: 3 },
  { id: "r-3o", code: "3/O", name: { tr: "Üçüncü Zabit", en: "Third Officer" }, department: "deck", sortOrder: 4 },
  { id: "r-ce", code: "C/E", name: { tr: "Başmühendis", en: "Chief Engineer" }, department: "engine", sortOrder: 5 },
  { id: "r-2e", code: "2/E", name: { tr: "İkinci Mühendis", en: "Second Engineer" }, department: "engine", sortOrder: 6 },
  { id: "r-bsn", code: "BSN", name: { tr: "Lostromo", en: "Bosun" }, department: "deck", sortOrder: 7 },
  { id: "r-ab", code: "AB", name: { tr: "Usta Gemici", en: "Able Seaman" }, department: "deck", sortOrder: 8 },
  { id: "r-olr", code: "OLR", name: { tr: "Yağcı", en: "Oiler" }, department: "engine", sortOrder: 9 },
  { id: "r-cook", code: "COOK", name: { tr: "Aşçı", en: "Cook" }, department: "catering", sortOrder: 10 },
];

const vessels: Vessel[] = [
  {
    id: "v-anadolu",
    name: "MV Anadolu Star",
    imoNo: "9634512",
    flag: "Malta",
    type: "bulk_carrier",
    dwt: 63500,
    builtYear: 2015,
    superintendentId: "ct-supt-1",
    imageUrl: "/vessels/bulk-carrier.svg",
    grossTonnage: 36452,
    portOfRegistry: "Valletta",
    registryNo: "9634512",
  },
  {
    id: "v-ege",
    name: "MT Ege Pioneer",
    imoNo: "9721480",
    flag: "Marshall Islands",
    type: "chemical_tanker",
    dwt: 19990,
    builtYear: 2017,
    superintendentId: "ct-supt-2",
    imageUrl: "/vessels/chemical-tanker.svg",
    grossTonnage: 11987,
    portOfRegistry: "Majuro",
    registryNo: "5127",
  },
];

const safeManning: SafeManningRequirement[] = [
  ...[
    ["r-mstr", 1],
    ["r-co", 1],
    ["r-2o", 1],
    ["r-3o", 1],
    ["r-ce", 1],
    ["r-2e", 1],
    ["r-ab", 2],
    ["r-olr", 1],
    ["r-cook", 1],
  ].map(([rankId, n]) => ({ vesselId: "v-anadolu", rankId: rankId as string, requiredCount: n as number })),
  ...[
    ["r-mstr", 1],
    ["r-co", 1],
    ["r-2o", 1],
    ["r-ce", 1],
    ["r-2e", 1],
    ["r-ab", 2],
    ["r-cook", 1],
  ].map(([rankId, n]) => ({ vesselId: "v-ege", rankId: rankId as string, requiredCount: n as number })),
];

type CrewSeed = {
  id: string;
  first: string;
  last: string;
  rank: string;
  status: CrewMember["status"];
  vessel?: string;
  signOn?: number; // gemiye katılış (gün, bugüne göre)
  months?: number; // kontrat süresi
  city: string;
  docExpiry: [number, number, number, number]; // pasaport, cüzdan, STCW, sağlık
  kin: [string, NextOfKin["relation"]];
  joinedDaysAgo: number; // şirkete giriş (gün önce)
  regular: boolean; // düzenli personel
};

const crewSeed: CrewSeed[] = [
  {
    id: "c01",
    first: "Ahmet",
    last: "Yılmaz",
    rank: "r-mstr",
    status: "onboard",
    vessel: "v-anadolu",
    signOn: -95,
    months: 4,
    city: "İstanbul",
    docExpiry: [1400, 1100, 800, 150],
    joinedDaysAgo: 4100,
    regular: true,
    kin: ["Ayşe Yılmaz", "spouse"],
  },
  {
    id: "c02",
    first: "Serkan",
    last: "Aydın",
    rank: "r-co",
    status: "onboard",
    vessel: "v-anadolu",
    signOn: -60,
    months: 6,
    city: "İzmir",
    docExpiry: [900, 52, 600, 210],
    joinedDaysAgo: 1500,
    regular: true,
    kin: ["Elif Aydın", "spouse"],
  },
  {
    id: "c03",
    first: "Emre",
    last: "Kaya",
    rank: "r-2o",
    status: "onboard",
    vessel: "v-anadolu",
    signOn: -140,
    months: 6,
    city: "Trabzon",
    docExpiry: [2100, 700, 24, 85],
    joinedDaysAgo: 980,
    regular: true,
    kin: ["Fatma Kaya", "mother"],
  },
  {
    id: "c04",
    first: "Hakan",
    last: "Çelik",
    rank: "r-ce",
    status: "onboard",
    vessel: "v-anadolu",
    signOn: -30,
    months: 4,
    city: "Mersin",
    docExpiry: [1200, 980, 1500, 300],
    joinedDaysAgo: 2900,
    regular: true,
    kin: ["Zeynep Çelik", "spouse"],
  },
  {
    id: "c05",
    first: "Burak",
    last: "Şahin",
    rank: "r-2e",
    status: "onboard",
    vessel: "v-anadolu",
    signOn: -75,
    months: 6,
    city: "Samsun",
    docExpiry: [-6, 400, 700, 160],
    joinedDaysAgo: 620,
    regular: false,
    kin: ["Hüseyin Şahin", "father"],
  },
  {
    id: "c06",
    first: "Mehmet",
    last: "Öztürk",
    rank: "r-ab",
    status: "onboard",
    vessel: "v-anadolu",
    signOn: -120,
    months: 6,
    city: "Rize",
    docExpiry: [1600, 1300, 900, 40],
    joinedDaysAgo: 1900,
    regular: true,
    kin: ["Hatice Öztürk", "spouse"],
  },
  {
    id: "c07",
    first: "Ali",
    last: "Koç",
    rank: "r-olr",
    status: "onboard",
    vessel: "v-anadolu",
    signOn: -20,
    months: 8,
    city: "Antalya",
    docExpiry: [1700, 1500, 1100, 330],
    joinedDaysAgo: 150,
    regular: false,
    kin: ["Emine Koç", "mother"],
  },
  {
    id: "c08",
    first: "Murat",
    last: "Demir",
    rank: "r-mstr",
    status: "onboard",
    vessel: "v-ege",
    signOn: -110,
    months: 4,
    city: "İstanbul",
    docExpiry: [1000, 640, 75, 200],
    joinedDaysAgo: 3600,
    regular: true,
    kin: ["Gülay Demir", "spouse"],
  },
  {
    id: "c09",
    first: "Cem",
    last: "Arslan",
    rank: "r-co",
    status: "onboard",
    vessel: "v-ege",
    signOn: -45,
    months: 4,
    city: "Kocaeli",
    docExpiry: [1300, 900, 1000, -3],
    joinedDaysAgo: 800,
    regular: false,
    kin: ["Merve Arslan", "spouse"],
  },
  {
    id: "c10",
    first: "Okan",
    last: "Polat",
    rank: "r-ce",
    status: "onboard",
    vessel: "v-ege",
    signOn: -100,
    months: 4,
    city: "Bursa",
    docExpiry: [500, 58, 640, 230],
    joinedDaysAgo: 2300,
    regular: true,
    kin: ["Sevgi Polat", "spouse"],
  },
  {
    id: "c11",
    first: "Yusuf",
    last: "Doğan",
    rank: "r-ab",
    status: "onboard",
    vessel: "v-ege",
    signOn: -10,
    months: 8,
    city: "Ordu",
    docExpiry: [1900, 1200, 1300, 340],
    joinedDaysAgo: 420,
    regular: false,
    kin: ["İbrahim Doğan", "father"],
  },
  {
    id: "c12",
    first: "Hasan",
    last: "Kurt",
    rank: "r-cook",
    status: "onboard",
    vessel: "v-ege",
    signOn: -150,
    months: 5,
    city: "Giresun",
    docExpiry: [800, 700, 500, 70],
    joinedDaysAgo: 1300,
    regular: true,
    kin: ["Nuray Kurt", "spouse"],
  },
  {
    id: "c13",
    first: "Kerem",
    last: "Yıldız",
    rank: "r-ce",
    status: "on_leave",
    city: "İzmir",
    docExpiry: [1100, 870, 950, 260],
    joinedDaysAgo: 1700,
    regular: true,
    kin: ["Burcu Yıldız", "spouse"],
  },
  {
    id: "c14",
    first: "Deniz",
    last: "Aksoy",
    rank: "r-3o",
    status: "available",
    city: "Çanakkale",
    docExpiry: [2400, 1800, 1700, 120],
    joinedDaysAgo: 900,
    regular: false,
    kin: ["Ceren Aksoy", "sibling"],
  },
  {
    id: "c15",
    first: "Onur",
    last: "Bulut",
    rank: "r-2o",
    status: "on_leave",
    city: "Zonguldak",
    docExpiry: [1500, 1200, 700, 190],
    joinedDaysAgo: 1100,
    regular: true,
    kin: ["Seda Bulut", "spouse"],
  },
  {
    id: "c16",
    first: "Tarık",
    last: "Erdem",
    rank: "r-ab",
    status: "on_leave",
    city: "Sinop",
    docExpiry: [1300, 1000, 900, 240],
    joinedDaysAgo: 2000,
    regular: true,
    kin: ["Ayten Erdem", "mother"],
  },
  {
    id: "c17",
    first: "Sinan",
    last: "Güneş",
    rank: "r-cook",
    status: "available",
    city: "Hatay",
    docExpiry: [900, 800, 600, 150],
    joinedDaysAgo: 500,
    regular: false,
    kin: ["Derya Güneş", "spouse"],
  },
];

const crew: CrewMember[] = crewSeed.map((c, i) => ({
  id: c.id,
  crewNo: `VCV-${String(1041 + i * 7)}`,
  firstName: c.first,
  lastName: c.last,
  birthDate: `${1972 + ((i * 3) % 27)}-${String((i % 12) + 1).padStart(2, "0")}-${String(((i * 5) % 27) + 1).padStart(2, "0")}`,
  nationality: "TR",
  rankId: c.rank,
  status: c.status,
  phone: `+90 53${i % 10} ${String(410 + i * 13).padStart(3, "0")} ${String(20 + i * 3).padStart(2, "0")} ${String(10 + i * 4).padStart(2, "0")}`,
  city: c.city,
  companyJoinDate: day(-c.joinedDaysAgo),
  isRegular: c.regular,
  photoUrl: c.id === "c03" ? "/avatars/c03.svg" : undefined,
  address: {
    line: `${["Atatürk", "Cumhuriyet", "İnönü", "Gazi", "Liman", "Deniz"][i % 6]} Cad. No:${12 + i * 3} D:${(i % 9) + 1}`,
    district: ["Merkez", "Kadıköy", "Karşıyaka", "Ortahisar", "Altıeylül", "Atakum"][i % 6],
    city: c.city,
    postalCode: String(34000 + i * 1117).slice(0, 5),
  },
  bank: {
    bankName: ["Ziraat Bankası", "İş Bankası", "Garanti BBVA", "Yapı Kredi", "Akbank", "VakıfBank"][i % 6],
    accountHolder: `${c.first} ${c.last}`,
    iban: `TR${String(33 + i).padStart(2, "0")} 00${String(10 + (i % 6) * 4)} 0${String(1000 + i * 37)} ${String(4521 + i * 113).padStart(4, "0")} ${String(7700 + i * 59).padStart(4, "0")} ${String(10 + i).padStart(2, "0")}`,
    currency: "USD",
    branch: `${c.city} ${["Merkez", "Liman", "Çarşı"][i % 3]} Şubesi`,
    accountNo: `${String(1200 + i * 37)}-${String(58810 + i * 911)}`,
  },
  advanceAccount: {
    bankName: ["Ziraat Bankası", "İş Bankası", "Garanti BBVA", "Yapı Kredi", "Akbank", "VakıfBank"][(i + 2) % 6],
    accountHolder: `${c.first} ${c.last}`,
    iban: `TR${String(12 + i).padStart(2, "0")} 00${String(46 + (i % 4) * 3)} 0${String(3000 + i * 53)} ${String(1180 + i * 71).padStart(4, "0")} ${String(6600 + i * 43).padStart(4, "0")} ${String(40 + i).padStart(2, "0")}`,
    currency: "USD",
    branch: `${c.city} Şubesi`,
    accountNo: `${String(3300 + i * 29)}-${String(71100 + i * 517)}`,
  },
  identity: {
    fatherName: ["Ahmet", "Mehmet", "Mustafa", "Ali", "Hüseyin", "Hasan", "İbrahim", "Osman", "Yusuf", "Ramazan"][i % 10],
    birthPlace: c.city,
    nationalId: String(10000000000 + ((i * 7919 + 12345) % 89999) * 1000003).slice(0, 10) + String(i % 10),
    sgkNo: `34${String(1000000 + i * 4711).padStart(8, "0")}`,
    registryPort: ["İstanbul", "İzmir", "Mersin", "Trabzon", "Bandırma", "Samsun"][i % 6],
    registryNo: String(12000 + i * 317),
    repatriationPlace: c.city,
  },
  allotment:
    c.kin[1] === "spouse" || c.kin[1] === "mother"
      ? {
          recipientName: c.kin[0],
          relation: c.kin[1],
          bankName: ["Ziraat Bankası", "İş Bankası", "Garanti BBVA"][i % 3],
          iban: `TR${String(61 + i).padStart(2, "0")} 00${String(12 + (i % 3) * 50)} 0${String(2000 + i * 41)} ${String(3301 + i * 97).padStart(4, "0")} ${String(5100 + i * 71).padStart(4, "0")} ${String(20 + i).padStart(2, "0")}`,
          percent: [30, 40, 50][i % 3],
        }
      : undefined,
  nextOfKin: {
    name: c.kin[0],
    relation: c.kin[1],
    phone: `+90 54${(i + 3) % 10} ${String(620 + i * 17).padStart(3, "0")} ${String(30 + i * 2).padStart(2, "0")} ${String(15 + i * 5).padStart(2, "0")}`,
  },
}));

const wageByRank: Record<string, number> = {
  "r-mstr": 11500,
  "r-co": 8200,
  "r-2o": 4600,
  "r-3o": 3700,
  "r-ce": 11000,
  "r-2e": 8000,
  "r-bsn": 2600,
  "r-ab": 1950,
  "r-olr": 1900,
  "r-cook": 2300,
};

ranks.forEach((r) => (r.baseWage = wageByRank[r.id]));

const ports: Record<string, { on: string; off: string }> = {
  "v-anadolu": { on: "Santos, BR", off: "Santos, BR" },
  "v-ege": { on: "Rotterdam, NL", off: "Rotterdam, NL" },
};

const contracts: Contract[] = [];
const assignments: Assignment[] = [];

crewSeed.forEach((c) => {
  if (!c.vessel || c.signOn === undefined || !c.months) return;
  const start = day(c.signOn);
  const end = day(c.signOn + Math.round(c.months * 30.4));
  const contractId = `k-${c.id}`;
  contracts.push({
    id: contractId,
    crewId: c.id,
    vesselId: c.vessel,
    rankId: c.rank,
    startDate: start,
    endDate: end,
    durationMonths: c.months,
    basicWage: wageByRank[c.rank],
    baseWage: Math.round(wageByRank[c.rank] * 0.374),
    currency: "USD",
    status: "active",
  });
  assignments.push({
    id: `a-${c.id}`,
    crewId: c.id,
    vesselId: c.vessel,
    rankId: c.rank,
    status: "onboard",
    signOnDate: start,
    signOnPort: ports[c.vessel].on,
    plannedSignOffDate: end,
    signOffPort: ports[c.vessel].off,
    actualSignOffDate: null,
    contractId,
  });
});

// İzindeki C/E Kerem Yıldız: MT Ege Pioneer'a, kontratı biten C/E Okan Polat'ın yerine planlandı
contracts.push({
  id: "k-c13",
  crewId: "c13",
  vesselId: "v-ege",
  rankId: "r-ce",
  startDate: day(12),
  endDate: day(12 + 122),
  durationMonths: 4,
  basicWage: wageByRank["r-ce"],
  baseWage: Math.round(wageByRank["r-ce"] * 0.374),
  currency: "USD",
  status: "draft",
});
assignments.push({
  id: "a-c13",
  crewId: "c13",
  vesselId: "v-ege",
  rankId: "r-ce",
  status: "planned",
  signOnDate: day(12),
  signOnPort: "Rotterdam, NL",
  plannedSignOffDate: day(12 + 122),
  signOffPort: null,
  actualSignOffDate: null,
  contractId: "k-c13",
  relievesAssignmentId: "a-c10",
});

// Geçmiş (tamamlanmış) görevler: izin süresi ve kaptanın birlikte çalıştığı personel bunlardan hesaplanır
const history: [string, string, string, number, number][] = [
  // [personel, gemi, rütbe, katılış (gün), ayrılış (gün)]
  ["c01", "v-anadolu", "r-mstr", -420, -290],
  ["c13", "v-anadolu", "r-2e", -410, -260],
  ["c14", "v-anadolu", "r-3o", -380, -95],
  ["c13", "v-ege", "r-ce", -230, -48],
  ["c11", "v-ege", "r-ab", -300, -60],
  ["c08", "v-ege", "r-mstr", -330, -200],
  ["c15", "v-anadolu", "r-2o", -400, -130],
  ["c16", "v-ege", "r-ab", -260, -35],
  ["c17", "v-ege", "r-cook", -320, -150],
];

// AB Mehmet Öztürk sağlık sebebiyle erken ayrılıyor; yerine AB Tarık Erdem planlandı (Santos, 12 gün sonra)
{
  const mehmet = assignments.find((a) => a.id === "a-c06");
  if (mehmet) {
    mehmet.plannedSignOffDate = day(12);
    mehmet.signOffReason = "medical";
    mehmet.signOffNote = "Sağlık raporu yenilemesi";
  }
  assignments.push({
    id: "a-c16",
    crewId: "c16",
    vesselId: "v-anadolu",
    rankId: "r-ab",
    status: "planned",
    signOnDate: day(12),
    signOnPort: "Santos, BR",
    plannedSignOffDate: null,
    signOffPort: null,
    actualSignOffDate: null,
    contractId: null,
    relievesAssignmentId: "a-c06",
  });
}
history.forEach(([crewId, vesselId, rankId, on, off], i) => {
  assignments.push({
    id: `a-h${i + 1}`,
    crewId,
    vesselId,
    rankId,
    status: "completed",
    signOnDate: day(on),
    signOnPort: ports[vesselId].on,
    plannedSignOffDate: day(off),
    signOffPort: ports[vesselId].off,
    actualSignOffDate: day(off),
    contractId: null,
  });
});

const docTemplates: { type: DocumentTypeCode; title: string; authority: string; validYears: number }[] = [
  { type: "passport", title: "Pasaport / Passport", authority: "T.C. İçişleri Bakanlığı", validYears: 10 },
  { type: "seamans_book", title: "Gemiadamı Cüzdanı / Seaman's Book", authority: "T.C. Ulaştırma ve Altyapı Bakanlığı", validYears: 10 },
  { type: "stcw", title: "STCW A-VI/1 Basic Safety Training", authority: "T.C. Ulaştırma ve Altyapı Bakanlığı", validYears: 5 },
  { type: "medical", title: "Gemiadamı Sağlık Raporu / Medical Certificate", authority: "Liman Başkanlığı Yetkili Hastane", validYears: 2 },
];

const documents: CrewDocument[] = crewSeed.flatMap((c, i) =>
  docTemplates.map((t, j) => {
    const expiry = c.docExpiry[j];
    return {
      id: `d-${c.id}-${t.type}`,
      crewId: c.id,
      type: t.type,
      title: t.title,
      documentNo: `${["U", "SB", "ST", "MR"][j]}${String(480211 + i * 1931 + j * 77)}`,
      issuedAt: day(expiry - t.validYears * 365),
      expiresAt: day(expiry),
      issuingAuthority: t.authority,
      status: expiry < 0 ? "expired" : "approved",
    } satisfies CrewDocument;
  }),
);

// Ek sertifikalar (rütbe ve gemi tipine göre)
const OFFICERS = ["r-mstr", "r-co", "r-2o", "r-3o", "r-ce", "r-2e"];
const DECK_OFFICERS = ["r-mstr", "r-co", "r-2o", "r-3o"];
const certTemplates: {
  key: string;
  type: DocumentTypeCode;
  title: string;
  authority: string;
  validYears: number | null;
  applies: (c: CrewSeed) => boolean;
}[] = [
  {
    key: "pscrb",
    type: "stcw",
    title: "STCW A-VI/2-1 Proficiency in Survival Craft and Rescue Boats",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: 5,
    applies: () => true,
  },
  {
    key: "sec",
    type: "stcw",
    title: "STCW A-VI/6-2 Designated Security Duties",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: null,
    applies: () => true,
  },
  {
    key: "mfa",
    type: "stcw",
    title: "STCW A-VI/4-1 Medical First Aid",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: null,
    applies: () => true,
  },
  {
    key: "aff",
    type: "stcw",
    title: "STCW A-VI/3 Advanced Fire Fighting",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: 5,
    applies: (c) => OFFICERS.includes(c.rank),
  },
  {
    key: "mcare",
    type: "stcw",
    title: "STCW A-VI/4-2 Medical Care",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: 5,
    applies: (c) => ["r-mstr", "r-co"].includes(c.rank),
  },
  {
    key: "coc",
    type: "coc",
    title: "Yeterlik Belgesi / Certificate of Competency (CoC)",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: 5,
    applies: (c) => OFFICERS.includes(c.rank),
  },
  {
    key: "goc",
    type: "coc",
    title: "GMDSS General Operator's Certificate (GOC)",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: 5,
    applies: (c) => DECK_OFFICERS.includes(c.rank),
  },
  {
    key: "ecdis",
    type: "stcw",
    title: "ECDIS Generic Training (IMO 1.27)",
    authority: "İTÜ Denizcilik Fakültesi",
    validYears: null,
    applies: (c) => DECK_OFFICERS.includes(c.rank),
  },
  {
    key: "boct",
    type: "stcw",
    title: "STCW A-V/1-1-1 Basic Oil & Chemical Tanker Cargo Operations",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: 5,
    applies: (c) => c.vessel === "v-ege" || c.id === "c13",
  },
  {
    key: "act",
    type: "stcw",
    title: "STCW A-V/1-1-3 Advanced Chemical Tanker Cargo Operations",
    authority: "T.C. Ulaştırma ve Altyapı Bakanlığı",
    validYears: 5,
    applies: (c) => (c.vessel === "v-ege" || c.id === "c13") && OFFICERS.includes(c.rank),
  },
];

crewSeed.forEach((c, i) => {
  const base = Math.max(c.docExpiry[2], 300);
  certTemplates
    .filter((t) => t.applies(c))
    .forEach((t, j) => {
      const expiry = t.validYears ? base + 45 * (j + 1) : null;
      const issued = expiry !== null ? expiry - (t.validYears as number) * 365 : -(400 + i * 31 + j * 57);
      documents.push({
        id: `d-${c.id}-${t.key}`,
        crewId: c.id,
        type: t.type,
        title: t.title,
        documentNo: `${t.key.toUpperCase()}-${String(30412 + i * 613 + j * 89)}`,
        issuedAt: day(issued),
        expiresAt: expiry !== null ? day(expiry) : null,
        issuingAuthority: t.authority,
        status: "approved",
      });
    });
});

// İkametgah belgesi onay bekliyor (Faz 3'te onay merkezinde görünecek)
documents.push({
  id: "d-c03-residence",
  crewId: "c03",
  type: "residence",
  title: "Yerleşim Yeri Belgesi (e-Devlet)",
  documentNo: "EDV-2026-88412",
  issuedAt: day(-3),
  expiresAt: null,
  issuingAuthority: "e-Devlet / Nüfus ve Vatandaşlık İşleri",
  status: "pending_review",
  submittedAt: dateTime(-3, "21:10"),
  submittedByUserId: "u-crew",
});

// Sağlık raporu yenilemesi onay bekliyor: onaylanınca eski raporun yerine geçer
documents.push({
  id: "d-c06-medical-renew",
  crewId: "c06",
  type: "medical",
  title: "Gemiadamı Sağlık Raporu / Medical Certificate",
  documentNo: "MR2026-55120",
  issuedAt: day(-2),
  expiresAt: day(728),
  issuingAuthority: "Liman Başkanlığı Yetkili Hastane",
  status: "pending_review",
  replacesDocumentId: "d-c06-medical",
  submittedAt: dateTime(-1, "16:45"),
  submittedByUserId: "u-c06",
});

const tickets: FlightTicket[] = [
  {
    id: "t-c13-join",
    crewId: "c13",
    assignmentId: "a-c13",
    direction: "joining",
    pnr: "QX7K2M",
    airline: "Turkish Airlines",
    flightNo: "TK1951",
    fromAirport: "IST",
    toAirport: "AMS",
    departureAt: dateTime(11, "07:45"),
    arrivalAt: dateTime(11, "10:20"),
  },
  {
    id: "t-c03-leave",
    crewId: "c03",
    assignmentId: "a-c03",
    direction: "leaving",
    pnr: "LM4R8Z",
    airline: "Turkish Airlines",
    flightNo: "TK16",
    fromAirport: "GRU",
    toAirport: "IST",
    departureAt: dateTime(43, "23:55"),
    arrivalAt: dateTime(44, "18:05"),
  },
];

const contacts: Contact[] = [
  {
    id: "ct-supt-1",
    type: "superintendent",
    name: "Kpt. Levent Aras",
    company: "Vessel CV Ship Management",
    phone: "+90 216 555 41 20",
    email: "l.aras@vesselcv.demo",
  },
  {
    id: "ct-supt-2",
    type: "superintendent",
    name: "Bşm. Tolga Ünal",
    company: "Vessel CV Ship Management",
    phone: "+90 216 555 41 32",
    email: "t.unal@vesselcv.demo",
  },
  {
    id: "ct-agent-santos",
    type: "agent",
    name: "Rafael Costa",
    company: "Atlantic Port Agency",
    phone: "+55 13 3219 4400",
    email: "ops@atlanticport.demo",
    port: "Santos, BR",
  },
  {
    id: "ct-agent-rtm",
    type: "agent",
    name: "Jeroen de Vries",
    company: "Delta Maritime Agency",
    phone: "+31 10 412 8800",
    email: "crew@deltamaritime.demo",
    port: "Rotterdam, NL",
  },
];

const announcements: Announcement[] = [
  {
    id: "an-1",
    title: { tr: "Yeni Crew Portal yayında", en: "The new Crew Portal is live" },
    body: {
      tr: "Belgelerinizi, kontratınızı ve uçak biletlerinizi artık tek ekrandan takip edebilirsiniz. Gemide internet olmadığında da son senkronize veriler görüntülenecek.",
      en: "You can now follow your documents, contract and flight tickets on one screen. Your last synced data stays available when there is no internet on board.",
    },
    publishedAt: dateTime(-1, "09:30"),
    pinned: true,
  },
  {
    id: "an-2",
    title: { tr: "Sağlık raporu yenileme hatırlatması", en: "Medical certificate renewal reminder" },
    body: {
      tr: "Sağlık raporunun bitişine 90 günden az kalan personelin, izin döneminde yetkili hastaneden randevu alması gerekmektedir.",
      en: "Crew whose medical certificate expires within 90 days must book an appointment with an approved hospital during their leave.",
    },
    publishedAt: dateTime(-6, "14:00"),
    pinned: false,
  },
  {
    id: "an-3",
    title: { tr: "Revize SMS prosedürü: Kapalı Alana Giriş", en: "Revised SMS procedure: Enclosed Space Entry" },
    body: {
      tr: "SMS-OP-07 Kapalı Alana Giriş prosedürü revize edildi. Gemide tüm personelin okuyup onaylaması gerekmektedir.",
      en: "SMS-OP-07 Enclosed Space Entry procedure has been revised. All crew on board must read and acknowledge it.",
    },
    publishedAt: dateTime(-12, "10:15"),
    pinned: false,
  },
];

const requests: CrewRequest[] = [
  {
    id: "rq-1",
    crewId: "c03",
    type: "sign_off",
    requestedDate: day(40),
    note: "Ailevi sebeplerle kontrat bitiminden 2 gün önce Santos'ta ayrılmak istiyorum.",
    status: "open",
    createdAt: dateTime(-2, "08:40"),
  },
  {
    id: "rq-2",
    crewId: "c06",
    type: "sign_off",
    requestedDate: day(20),
    note: "Sağlık raporum yenilenmeli, bir sonraki limanda izne çıkmak istiyorum.",
    status: "approved",
    responseNote: "Onaylandı, yerinize AB Tarık Erdem planlandı.",
    createdAt: dateTime(-5, "19:15"),
  },
  {
    id: "rq-3",
    crewId: "c14",
    type: "sign_on",
    requestedDate: day(15),
    note: "15 gün sonra gemiye katılmaya hazırım.",
    status: "open",
    createdAt: dateTime(-1, "11:05"),
  },
  {
    id: "rq-4",
    crewId: "c11",
    type: "sign_off",
    requestedDate: day(-70),
    note: "Kontrat bitiminde izne çıkış.",
    status: "approved",
    createdAt: dateTime(-90, "10:00"),
    responseNote: "Onaylandı, rölyef planlandı.",
  },
  {
    id: "rq-5",
    crewId: "c05",
    type: "master_change",
    requestedDate: day(25),
    note: "Pasaportunun süresi doldu, limanda vize işlemleri yapılamıyor. Bir sonraki uygun limanda değişimini talep ediyorum.",
    status: "open",
    createdAt: dateTime(-1, "06:30"),
    requestedByUserId: "u-v-anadolu",
    masterReason: "other",
  },
];

const notifications: AppNotification[] = [
  {
    id: "nt-1",
    userId: "u-crew",
    type: "document",
    title: { tr: "STCW belgenizin süresi doluyor", en: "Your STCW certificate is expiring" },
    body: {
      tr: "STCW A-VI/1 Basic Safety Training belgenizin bitişine 30 günden az kaldı. Lütfen yenileme için ofisle iletişime geçin.",
      en: "Your STCW A-VI/1 Basic Safety Training certificate expires in less than 30 days. Please contact the office for renewal.",
    },
    createdAt: dateTime(0, "08:00"),
    readAt: null,
    link: "/portal/documents",
  },
  {
    id: "nt-2",
    userId: "u-crew",
    type: "flight",
    title: { tr: "Dönüş uçak biletiniz eklendi", en: "Your return flight ticket was added" },
    body: {
      tr: "TK16 GRU → IST uçuşunuz için bilet kesildi (PNR LM4R8Z). Detaylar Görevler ekranında.",
      en: "Your ticket for TK16 GRU → IST has been issued (PNR LM4R8Z). Details are on the Assignments screen.",
    },
    createdAt: dateTime(-1, "16:20"),
    readAt: null,
    link: "/portal/assignments",
  },
  {
    id: "nt-3",
    userId: "u-crew",
    type: "request",
    title: { tr: "Sign-Off talebiniz alındı", en: "Your sign-off request was received" },
    body: {
      tr: "İzne çıkış talebiniz ofise iletildi. Yanıtlandığında bildirim alacaksınız.",
      en: "Your sign-off request has been sent to the office. You will be notified when it is answered.",
    },
    createdAt: dateTime(-2, "08:41"),
    readAt: dateTime(-2, "09:00"),
    link: "/portal/portalRequests",
  },
  {
    id: "nt-4",
    userId: "u-crew",
    type: "announcement",
    title: { tr: "Yeni duyuru: Yeni Crew Portal yayında", en: "New announcement: The new Crew Portal is live" },
    body: {
      tr: "Şirket yeni bir duyuru yayınladı.",
      en: "The company published a new announcement.",
    },
    createdAt: dateTime(-1, "09:30"),
    readAt: dateTime(-1, "12:10"),
    link: "/portal/home",
  },
  {
    id: "nt-5",
    userId: "u-crew",
    type: "contract",
    title: { tr: "Kontratınızın bitimine 45 günden az kaldı", en: "Less than 45 days left on your contract" },
    body: {
      tr: "MV Anadolu Star kontratınız yakında sona eriyor. Ayrılış planınız ofis tarafından hazırlanıyor.",
      en: "Your MV Anadolu Star contract ends soon. The office is preparing your sign-off plan.",
    },
    createdAt: dateTime(-3, "10:00"),
    readAt: dateTime(-3, "18:45"),
    link: "/portal/assignments",
  },
];

const users: User[] = [
  { id: "u-admin", role: "admin", fullName: "Selin Akın", phone: "+90 532 100 00 01", email: "admin@vesselcv.demo" },
  { id: "u-crewing", role: "crewing", fullName: "Barış Ercan", phone: "+90 532 100 00 02", email: "crewing@vesselcv.demo" },
  { id: "u-crew", role: "crew", fullName: "Emre Kaya", phone: crew[2].phone, crewMemberId: "c03" },
];

// Gemi hesapları: kişiye değil gemiye bağlıdır (kaptan değişse de hesap gemide kalır). Giriş: geminin uydu telefonu + şifre.
vessels.forEach((v, i) => users.push({ id: `u-${v.id}`, role: "vessel", fullName: v.name, phone: `+870 773 100 00${i + 1}`, vesselId: v.id }));

// Ofisin açtığı diğer personel portal hesapları (kaptanlar dahil: kaptan da normal personel gibi portalı kullanır) (bildirimler bu hesaplara gider).
// Deniz Aksoy (c14) ve Sinan Güneş (c17) için henüz hesap açılmadı: Kullanıcılar ekranında demo için.
crew
  .filter((c) => !users.some((u) => u.crewMemberId === c.id) && c.id !== "c14" && c.id !== "c17")
  .forEach((c) => {
    users.push({ id: `u-${c.id}`, role: "crew", fullName: `${c.firstName} ${c.lastName}`, phone: c.phone, crewMemberId: c.id });
  });

// Demo şifreleri: herkes "Demo1234". Tarık Erdem (c16) ofisin verdiği geçici şifre "Gecici12" ile
// ilk kez girecek ve şifresini değiştirmek zorunda kalacak.
export const DEMO_PASSWORD = "Demo1234";
users.forEach((u, i) => {
  const temp = u.crewMemberId === "c16";
  u.passwordHash = hashPassword(u.id, temp ? "Gecici12" : DEMO_PASSWORD);
  u.mustChangePassword = temp;
  u.active = true;
  u.createdAt = dateTime(-400 + i * 9, "10:00");
});

// Başka şirketlerdeki önceki deniz hizmeti
const seaService: SeaServiceRecord[] = [];
const formerCompanies = ["Arkas Denizcilik", "Ciner Gemi", "Yasa Denizcilik", "Beşiktaş Denizcilik", "Densa Tanker", "Pasifik Denizcilik"];
const formerVessels: Record<string, [string, string][]> = {
  deck: [
    ["MV Kaptan Ömer", "Bulk Carrier"],
    ["MV Sea Pearl", "General Cargo"],
    ["MV Aegean Wind", "Bulk Carrier"],
  ],
  engine: [
    ["MT Marmara Star", "Oil Tanker"],
    ["MV Black Sea Trader", "General Cargo"],
    ["MV Bosphorus", "Container"],
  ],
  catering: [
    ["MV Anka", "Bulk Carrier"],
    ["MV Taurus", "Container"],
    ["MT Lena", "Chemical Tanker"],
  ],
};
crewSeed.forEach((c, i) => {
  const dept = ranks.find((r) => r.id === c.rank)?.department ?? "deck";
  const count = 2 + (i % 2);
  let cursor = -c.joinedDaysAgo - 60;
  for (let j = 0; j < count; j++) {
    const len = 150 + ((i + j) % 4) * 30;
    const [vesselName, vesselType] = formerVessels[dept][(i + j) % 3];
    seaService.push({
      id: `ss-${c.id}-${j}`,
      crewId: c.id,
      company: formerCompanies[(i + j) % formerCompanies.length],
      vesselName,
      vesselType,
      rankId: c.rank,
      signOn: day(cursor - len),
      signOff: day(cursor),
    });
    cursor -= len + 90 + ((i * j) % 3) * 30;
  }
});

// Kontrat imzaları: aktif kontratlar iki taraflı imzalı (geçerli); Kerem'in yeni kontratı gemide imza bekliyor
contracts.forEach((k) => {
  if (k.status === "active") {
    k.signing = {
      officeFile: { name: `${k.id}-ofis-imzali.pdf` },
      officeSignedAt: dateTime(-1 - k.durationMonths * 30, "10:00"),
      officeSignedBy: "Selin Akın",
      crewFile: { name: `${k.id}-personel-imzali.pdf` },
      crewSignedAt: dateTime(-(k.durationMonths * 30) + 2, "15:30"),
      crewUploadedBy: "Kpt.",
    };
  }
});
const kerem = contracts.find((k) => k.id === "k-c13");
if (kerem) kerem.signing = { officeFile: { name: "k-c13-ofis-imzali.pdf" }, officeSignedAt: dateTime(-2, "11:00"), officeSignedBy: "Barış Ercan" };

// Bilet ücretleri
tickets.forEach((tk, i) => {
  tk.price = 640 + i * 85;
  tk.currency = "EUR";
});

// Yol masrafları
const expenses: TravelExpense[] = [
  {
    id: "ex-1",
    crewId: "c13",
    assignmentId: "a-c13",
    category: "hotel",
    date: day(-1),
    amount: 145,
    currency: "EUR",
    note: "Rotterdam, katılış öncesi 1 gece",
    receipt: { name: "hotel-rotterdam.pdf", mimeType: "application/pdf" },
    submittedByUserId: "u-c13",
    submittedByName: "Kerem Yıldız",
    status: "pending",
    createdAt: dateTime(-1, "14:00"),
  },
  {
    id: "ex-2",
    crewId: "c13",
    assignmentId: "a-c13",
    category: "transfer",
    date: day(-1),
    amount: 60,
    currency: "EUR",
    note: "Havalimanı → otel taksi",
    submittedByUserId: "u-c13",
    submittedByName: "Kerem Yıldız",
    status: "pending",
    createdAt: dateTime(-1, "14:05"),
  },
  {
    id: "ex-3",
    crewId: "c11",
    category: "visa",
    date: day(-20),
    amount: 80,
    currency: "EUR",
    note: "Schengen vizesi",
    receipt: { name: "vize-dekont.jpg", mimeType: "image/jpeg" },
    submittedByUserId: "u-c11",
    submittedByName: "Yusuf Doğan",
    status: "approved",
    approvedAmount: 80,
    approvedCurrency: "EUR",
    reviewedAt: dateTime(-18, "10:00"),
    reviewedBy: "Selin Akın",
    payrollItemId: "pi-1",
    createdAt: dateTime(-25, "09:00"),
  },
  {
    id: "ex-4",
    crewId: "c11",
    category: "meal",
    date: day(-11),
    amount: 35,
    currency: "EUR",
    note: "Aktarma bekleme, yemek",
    submittedByUserId: "u-c11",
    submittedByName: "Yusuf Doğan",
    status: "partial",
    approvedAmount: 20,
    approvedCurrency: "EUR",
    reviewNote: "Günlük yemek limiti 20 EUR.",
    reviewedAt: dateTime(-9, "10:00"),
    reviewedBy: "Selin Akın",
    payrollItemId: "pi-2",
    createdAt: dateTime(-10, "09:00"),
  },
  {
    id: "ex-5",
    crewId: "c03",
    category: "baggage",
    date: day(-3),
    amount: 1200,
    currency: "TRY",
    note: "Fazla bagaj (ekipman)",
    receipt: { name: "bagaj-fis.jpg", mimeType: "image/jpeg" },
    submittedByUserId: "u-v-anadolu",
    submittedByName: "MV Anadolu Star",
    status: "pending",
    createdAt: dateTime(-2, "09:00"),
  },
  {
    // Kaptan da Kerem Yıldız adına aynı türde ve tutarda masraf girmiş: ofiste yalnızca personelinki görünür
    id: "ex-6",
    crewId: "c13",
    assignmentId: "a-c13",
    category: "hotel",
    date: day(-1),
    amount: 145,
    currency: "EUR",
    note: "Rotterdam otel (gemi girdi)",
    submittedByUserId: "u-v-ege",
    submittedByName: "MT Ege Pioneer",
    status: "pending",
    createdAt: dateTime(-1, "18:00"),
  },
];
expenses.forEach((e) => (e.submittedByCrewId = users.find((u) => u.id === e.submittedByUserId)?.crewMemberId));

const payrollItems: PayrollItem[] = [
  {
    id: "pi-1",
    crewId: "c11",
    type: "travel_expense",
    period: day(-18).slice(0, 7),
    amount: 80,
    currency: "EUR",
    description: "Yol masrafı: Vize",
    sourceExpenseId: "ex-3",
    createdAt: dateTime(-18, "10:00"),
  },
  {
    id: "pi-2",
    crewId: "c11",
    type: "travel_expense",
    period: day(-9).slice(0, 7),
    amount: 20,
    currency: "EUR",
    description: "Yol masrafı: Yemek (kısmi)",
    sourceExpenseId: "ex-4",
    createdAt: dateTime(-9, "10:00"),
  },
];

// Bordro ek kalemleri: gemide nakit avans, kantin (bond) kesintisi, ikramiye
{
  const cur = currentPeriod(new Date(day(0) + "T12:00:00"));
  const prev = shiftPeriod(cur, -1);
  const prev2 = shiftPeriod(cur, -2);
  const extra: Omit<PayrollItem, "id" | "createdAt">[] = [
    { crewId: "c03", type: "advance", period: prev2, amount: 300, currency: "USD", description: "Gemide nakit avans (Santos)" },
    { crewId: "c03", type: "slopchest", period: prev, amount: 42.5, currency: "USD", description: "Slopchest: sigara, şampuan, atıştırmalık" },
    { crewId: "c03", type: "advance", period: prev, amount: 200, currency: "USD", description: "Gemide nakit avans" },
    { crewId: "c01", type: "bonus", period: prev, amount: 500, currency: "USD", description: "Sorunsuz vetting denetimi ikramiyesi" },
    { crewId: "c06", type: "advance", period: prev, amount: 150, currency: "USD", description: "Gemide nakit avans" },
    { crewId: "c03", type: "slopchest", period: cur, amount: 18, currency: "USD", description: "Slopchest: kişisel bakım" },
    { crewId: "c03", type: "advance", period: cur, amount: 250, currency: "USD", description: "Gemide nakit avans (Santos)" },
    { crewId: "c09", type: "overtime", period: cur, amount: 120, currency: "USD", description: "Ek mesai: liman operasyonu (16 saat)" },
    { crewId: "c12", type: "slopchest", period: cur, amount: 35, currency: "USD", description: "Slopchest: telefon kartı" },
  ];
  // Avans ve slopchest kayıtlarını gemi girer; ikramiye ve ek mesaiyi ofis
  const vesselOf: Record<string, string> = { c01: "v-anadolu", c03: "v-anadolu", c06: "v-anadolu", c09: "v-ege", c12: "v-ege" };
  extra.forEach((e, i) => {
    const byVessel = e.type === "advance" || e.type === "slopchest";
    const v = vessels.find((x) => x.id === vesselOf[e.crewId]);
    payrollItems.push({
      ...e,
      id: `pi-x${i + 1}`,
      createdBy: byVessel ? v?.name : "Selin Akın",
      createdByUserId: byVessel ? `u-${v?.id}` : "u-admin",
      vesselId: v?.id,
      date: `${e.period}-${e.period === cur ? "12" : "18"}`,
      createdAt: dateTime(-3, "11:00"),
    });
  });
}

// Geçmiş iki ayın bordroları: 2 ay önce yayınlandı, teyit edildi, ödendi; geçen ay yayınlandı, teyit sürüyor, ödeme bekliyor (bu ay taslak)
const payslips: Payslip[] = [];
{
  const cur = currentPeriod(new Date(day(0) + "T12:00:00"));
  [shiftPeriod(cur, -2), shiftPeriod(cur, -1)].forEach((period, pi) => {
    const last = pi === 1;
    const drafts = computePeriod(period, { crew, assignments, contracts, ranks, items: payrollItems });
    const [y, m] = period.split("-").map(Number);
    const paidAt = `${shiftPeriod(period, 1)}-05T11:00:00`;
    drafts.forEach((d, i) => {
      const ref = (k: string) => `TRF${period.replace("-", "")}${k}${String(i + 1).padStart(3, "0")}`;
      payslips.push({
        ...d,
        id: `ps-${period}-${d.crewId}`,
        publishedAt: `${y}-${String(m).padStart(2, "0")}-28T10:00:00`,
        publishedBy: "Selin Akın",
        allotment: d.allotment ? (last ? d.allotment : { ...d.allotment, status: "paid", paidAt, reference: ref("A") }) : undefined,
        toCrew: last ? d.toCrew : { ...d.toCrew, status: "paid", paidAt, reference: ref("C") },
        // Personel teyidi: geçen ay Emre Kaya (demo) ve Cem Arslan henüz teyit etmedi
        crewConfirm:
          last && (d.crewId === "c03" || d.crewId === "c09")
            ? undefined
            : {
                at: `${y}-${String(m).padStart(2, "0")}-${i % 4 === 3 ? "30" : "29"}T09:${String(10 + i).padStart(2, "0")}:00`,
                by: i % 5 === 4 ? "office" : "crew",
                byName: i % 5 === 4 ? "Selin Akın" : `${crew.find((c) => c.id === d.crewId)?.firstName} ${crew.find((c) => c.id === d.crewId)?.lastName}`,
              },
      });
    });
  });
}

// Performans değerlendirmeleri
const appraisals: Appraisal[] = [];
{
  const sc = (v: number[]): Record<AppraisalCriterion, number> => ({
    knowledge: v[0],
    performance: v[1],
    safety: v[2],
    teamwork: v[3],
    leadership: v[4],
    discipline: v[5],
    communication: v[6],
    adaptability: v[7],
  });
  const avg = (r: Record<AppraisalCriterion, number>) => {
    const vals = Object.values(r).filter((x) => x > 0);
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  };
  const byId = (id: string) => assignments.find((a) => a.id === id)!;
  const rows: Omit<Appraisal, "id" | "overall" | "createdAt">[] = [
    {
      crewId: "c13",
      vesselId: "v-ege",
      rankId: "r-ce",
      assignmentId: "a-h4",
      reason: "sign_off",
      periodFrom: byId("a-h4").signOnDate!,
      periodTo: byId("a-h4").actualSignOffDate!,
      scores: sc([5, 5, 5, 4, 5, 4, 4, 5]),
      recommendation: "re_employ",
      strengths: "Ana makine bakım planını eksiksiz yürüttü, makine dairesi ekibini iyi yönetti.",
      improvements: "Rapor ve kayıtların zamanında ofise gönderilmesi.",
      evaluatorName: "Kpt. Murat Demir",
      evaluatorRole: "master",
      createdByUserId: "u-v-ege",
      crewAck: { at: dateTime(-45, "09:30"), comment: "Teşekkür ederim." },
    },
    {
      crewId: "c16",
      vesselId: "v-ege",
      rankId: "r-ab",
      assignmentId: "a-h8",
      reason: "sign_off",
      periodFrom: byId("a-h8").signOnDate!,
      periodTo: byId("a-h8").actualSignOffDate!,
      scores: sc([4, 4, 4, 4, 0, 4, 3, 4]),
      recommendation: "re_employ",
      strengths: "Güverte bakımında istekli ve dikkatli.",
      improvements: "İngilizce iletişim (VHF / pilot iletişimi).",
      training: "Maritime English kursu önerilir.",
      evaluatorName: "Kpt. Murat Demir",
      evaluatorRole: "master",
      createdByUserId: "u-v-ege",
    },
    {
      crewId: "c11",
      vesselId: "v-ege",
      rankId: "r-ab",
      assignmentId: "a-h5",
      reason: "sign_off",
      periodFrom: byId("a-h5").signOnDate!,
      periodTo: byId("a-h5").actualSignOffDate!,
      scores: sc([3, 4, 3, 4, 0, 3, 3, 4]),
      recommendation: "re_employ",
      improvements: "Kişisel koruyucu donanım kullanımında daha dikkatli olmalı.",
      evaluatorName: "Kpt. Murat Demir",
      evaluatorRole: "master",
      createdByUserId: "u-v-ege",
    },
    {
      crewId: "c14",
      vesselId: "v-anadolu",
      rankId: "r-3o",
      assignmentId: "a-h3",
      reason: "sign_off",
      periodFrom: byId("a-h3").signOnDate!,
      periodTo: byId("a-h3").actualSignOffDate!,
      scores: sc([5, 5, 5, 5, 4, 5, 4, 5]),
      recommendation: "promote",
      strengths: "Köprüüstü vardiyası ve ECDIS kullanımında çok başarılı. 2. Zabitliğe hazır.",
      evaluatorName: "Kpt. Ahmet Yılmaz",
      evaluatorRole: "master",
      createdByUserId: "u-v-anadolu",
    },
    {
      crewId: "c17",
      vesselId: "v-ege",
      rankId: "r-cook",
      assignmentId: "a-h9",
      reason: "sign_off",
      periodFrom: byId("a-h9").signOnDate!,
      periodTo: byId("a-h9").actualSignOffDate!,
      scores: sc([2, 2, 3, 2, 0, 2, 3, 3]),
      recommendation: "not_recommended",
      improvements: "Kumanya stok takibi ve mutfak hijyeni kurallarına uyulmadı; mürettebattan şikayet geldi.",
      evaluatorName: "Kpt. Murat Demir",
      evaluatorRole: "master",
      createdByUserId: "u-v-ege",
      officeNote: { note: "Bir sonraki planlamada aşçı olarak önerilmeyecek.", by: "Selin Akın", at: dateTime(-140, "10:00") },
    },
    {
      crewId: "c03",
      vesselId: "v-anadolu",
      rankId: "r-2o",
      assignmentId: "a-c03",
      reason: "periodic",
      periodFrom: byId("a-c03").signOnDate!,
      periodTo: day(-6),
      scores: sc([4, 4, 5, 4, 4, 4, 4, 4]),
      recommendation: "re_employ",
      strengths: "Seyir planlaması ve harita düzeltmelerini düzenli yapıyor.",
      improvements: "Genç tayfaların eğitiminde daha aktif rol alabilir.",
      training: "ECDIS tip eğitimi (gemideki cihaz için).",
      evaluatorName: "Kpt. Ahmet Yılmaz",
      evaluatorRole: "master",
      createdByUserId: "u-v-anadolu",
    },
  ];
  rows.forEach((r, i) =>
    appraisals.push({ ...r, id: `ap-${i + 1}`, overall: avg(r.scores), createdAt: r.periodTo + (r.reason === "periodic" ? "T15:00:00" : "T08:00:00") }),
  );
}

// ISM evrakları: son fazda şirketin vereceği evrak listesiyle doldurulacak (şimdilik boş)
const ism: IsmDocument[] = [];

// Ofis ve kaptan bildirimleri
const officeNotes: Omit<AppNotification, "id" | "userId">[] = [
  {
    type: "request",
    title: { tr: "Gemi değişim talebi: 2/E Burak Şahin", en: "Vessel change request: 2/E Burak Şahin" },
    body: { tr: "MV Anadolu Star · sebep: Diğer. Pasaportunun süresi doldu.", en: "MV Anadolu Star · reason: Other. Passport has expired." },
    createdAt: dateTime(-1, "06:30"),
    readAt: null,
    link: "/office/fleet/v-anadolu",
  },
  {
    type: "request",
    title: { tr: "Yeni Sign-Off talebi: Emre Kaya", en: "New sign-off request: Emre Kaya" },
    body: {
      tr: "MV Anadolu Star · 2/O · kontrat bitiminden 2 gün önce ayrılmak istiyor.",
      en: "MV Anadolu Star · 2/O · wants to sign off 2 days before contract end.",
    },
    createdAt: dateTime(-2, "08:40"),
    readAt: null,
    link: "/office/fleet/v-anadolu",
  },
  {
    type: "request",
    title: { tr: "Yeni Sign-Off talebi: Mehmet Öztürk", en: "New sign-off request: Mehmet Öztürk" },
    body: {
      tr: "MV Anadolu Star · AB · sağlık raporu yenilemesi için izne çıkmak istiyor.",
      en: "MV Anadolu Star · AB · wants leave to renew his medical certificate.",
    },
    createdAt: dateTime(-5, "19:15"),
    readAt: null,
    link: "/office/fleet/v-anadolu",
  },
  {
    type: "request",
    title: { tr: "Sign-On talebi: Deniz Aksoy", en: "Sign-on request: Deniz Aksoy" },
    body: { tr: "3/O · 15 gün sonra gemiye katılmaya hazır.", en: "3/O · ready to join in 15 days." },
    createdAt: dateTime(-1, "11:05"),
    readAt: null,
    link: "/office/crew",
  },
  {
    type: "document",
    title: { tr: "Süresi dolan belge: Cem Arslan", en: "Expired document: Cem Arslan" },
    body: { tr: "MT Ege Pioneer · C/O · sağlık raporunun süresi doldu.", en: "MT Ege Pioneer · C/O · medical certificate has expired." },
    createdAt: dateTime(-3, "07:00"),
    readAt: null,
    link: "/office/fleet/v-ege",
  },
  {
    type: "document",
    title: { tr: "Süresi dolan belge: Burak Şahin", en: "Expired document: Burak Şahin" },
    body: { tr: "MV Anadolu Star · 2/E · pasaportunun süresi doldu.", en: "MV Anadolu Star · 2/E · passport has expired." },
    createdAt: dateTime(-6, "07:00"),
    readAt: dateTime(-6, "09:30"),
    link: "/office/fleet/v-anadolu",
  },
];

const masterNotes: Omit<AppNotification, "id" | "userId">[] = [
  {
    type: "request",
    title: { tr: "Emre Kaya izin talebi oluşturdu", en: "Emre Kaya created a sign-off request" },
    body: {
      tr: "2/O Emre Kaya, kontrat bitiminden 2 gün önce Santos'ta ayrılmak istiyor.",
      en: "2/O Emre Kaya wants to sign off in Santos 2 days before contract end.",
    },
    createdAt: dateTime(-2, "08:45"),
    readAt: null,
    link: "/office/crew",
  },
  {
    type: "document",
    title: { tr: "Gemide süresi dolan belge", en: "Expired document on board" },
    body: { tr: "2/E Burak Şahin'in pasaportunun süresi doldu.", en: "2/E Burak Şahin's passport has expired." },
    createdAt: dateTime(-6, "07:00"),
    readAt: null,
    link: "/office/dashboard",
  },
];

// Kaptanın kendi (kişisel) bildirimi artık kendi personel hesabına gider
notifications.push({
  id: "nt-u-c01-contract",
  userId: "u-c01",
  type: "contract",
  title: { tr: "Kontratınızın bitimine 30 günden az kaldı", en: "Less than 30 days left on your contract" },
  body: {
    tr: "MV Anadolu Star kontratınız yakında sona eriyor. Ofis rölyef planlamasını yapıyor.",
    en: "Your MV Anadolu Star contract ends soon. The office is planning your relief.",
  },
  createdAt: dateTime(-4, "10:00"),
  readAt: dateTime(-4, "12:00"),
  link: "/portal/assignments",
});

notifications.push(
  {
    id: "nt-pay-1",
    userId: "u-crew",
    type: "payroll",
    title: { tr: "Bordronuz yayınlandı", en: "Your payslip was published" },
    body: {
      tr: "Geçen ayın bordrosu Cüzdan ekranında. Ödeme hesabınıza gönderildi.",
      en: "Last month's payslip is in your Wallet. Payment was sent to your account.",
    },
    createdAt: dateTime(-16, "10:00"),
    readAt: null,
    link: "/portal/wallet",
  },
  {
    id: "nt-apr-1",
    userId: "u-crew",
    type: "appraisal",
    title: { tr: "Yeni performans değerlendirmesi", en: "New performance appraisal" },
    body: {
      tr: "Kaptanınız dönemsel değerlendirmenizi doldurdu. Okuyup görüşünüzü ekleyebilirsiniz.",
      en: "Your master completed your periodic appraisal. Read it and add your comment.",
    },
    createdAt: dateTime(-6, "15:00"),
    readAt: null,
    link: "/portal/appraisals",
  },
);
["u-admin", "u-crewing"].forEach((userId) => officeNotes.forEach((n, i) => notifications.push({ ...n, id: `nt-${userId}-${i + 1}`, userId })));
masterNotes.forEach((n, i) => notifications.push({ ...n, id: `nt-u-v-anadolu-${i + 1}`, userId: "u-v-anadolu" }));

// QMS dokümanları (Okudum-Onayladım takibi)
const qms: QmsDocument[] = [
  {
    id: "qms-1",
    code: "SMS-OP-07",
    title: "Kapalı Alana Giriş Prosedürü",
    revision: "Rev. 4",
    summary: "Kapalı alana giriş izni, gaz ölçümü, gözcü ve kurtarma ekipmanı kuralları revize edildi. Gemideki tüm personelin okuyup onaylaması zorunludur.",
    publishedAt: dateTime(-12, "10:15"),
    publishedBy: "Selin Akın",
    acks: { "u-v-anadolu": dateTime(-11, "08:00"), "u-c02": dateTime(-11, "09:30"), "u-c09": dateTime(-10, "14:20") },
  },
  {
    id: "qms-2",
    code: "SMS-EN-03",
    title: "Çöp Yönetim Planı (MARPOL Ek-V)",
    revision: "Rev. 2",
    summary: "Çöp kategorileri, ayrıştırma ve çöp kayıt defteri doldurma kuralları güncellendi.",
    publishedAt: dateTime(-4, "11:00"),
    publishedBy: "Barış Ercan",
    vesselIds: ["v-anadolu"],
    acks: { "u-v-anadolu": dateTime(-3, "07:45") },
  },
  {
    id: "qms-3",
    code: "CIR-2026-12",
    title: "Sirküler: Gemide Siber Güvenlik",
    revision: "Rev. 0",
    summary: "Kişisel cihazların gemi ağına bağlanması, şüpheli e-postalar ve USB kullanımı hakkında kurallar.",
    publishedAt: dateTime(-1, "15:30"),
    publishedBy: "Selin Akın",
    acks: {},
  },
];

// Personel ile ofis yazışmaları
const messages: Message[] = [
  {
    id: "msg-1",
    crewId: "c03",
    fromUserId: "u-crew",
    fromName: "Emre Kaya",
    fromOffice: false,
    body: "Merhaba, izin dönüşü İstanbul yerine İzmir'e bilet alınabilir mi?",
    createdAt: dateTime(-2, "20:15"),
    readAt: dateTime(-1, "09:05"),
  },
  {
    id: "msg-2",
    crewId: "c03",
    fromUserId: "u-crewing",
    fromName: "Barış Ercan",
    fromOffice: true,
    body: "Merhaba Emre Bey, mümkün. Ayrılış tarihiniz netleşince İzmir için bilet planlayacağız.",
    createdAt: dateTime(-1, "09:10"),
    readAt: null,
  },
  {
    id: "msg-3",
    crewId: "c06",
    fromUserId: "u-c06",
    fromName: "Mehmet Öztürk",
    fromOffice: false,
    body: "Yeni sağlık raporumu yükledim, onaylayabilir misiniz?",
    createdAt: dateTime(-1, "16:50"),
    readAt: null,
  },
  {
    // Gemi hesabının yazışması: konuşma gemiye aittir
    id: "msg-4",
    crewId: "v-anadolu",
    fromUserId: "u-v-anadolu",
    fromName: "MV Anadolu Star",
    fromOffice: false,
    body: "Rotterdam'da kumanya teslimatı için acente bilgisi rica ederiz.",
    createdAt: dateTime(-1, "09:15"),
    readAt: dateTime(-1, "10:00"),
  },
];

// Anonim şikayetler: gönderen bilgisi tutulmaz, yalnızca takip kodu
const complaints: Complaint[] = [
  {
    id: "cp-1",
    trackingCode: "SK-7KQ2-M4TD",
    // Emre Kaya'nın (u-crew) şikayeti: sahip anahtarı tek yönlü, ofiste görünmez
    ownerKey: sha256("vessel-cv:complaint-owner:u-crew"),
    category: "food",
    subject: "Kumanya kalitesi",
    body: "Son iki haftadır taze sebze ve meyve verilmiyor, kumanya listesi ile gelen ürünler uyuşmuyor.",
    createdAt: dateTime(-6, "22:40"),
    status: "reviewing",
    replies: [
      {
        fromOffice: true,
        body: "Bildiriminiz için teşekkürler. Kumanya tedarikçisi ile görüşüldü, bir sonraki limanda ek teslimat planlandı.",
        createdAt: dateTime(-4, "10:00"),
      },
    ],
  },
  {
    id: "cp-2",
    trackingCode: "SK-P3XA-9HRV",
    category: "work_hours",
    subject: "Dinlenme saatleri",
    body: "Liman operasyonlarında dinlenme saatleri MLC kurallarına uygun tutulmuyor, kayıtlar farklı giriliyor.",
    createdAt: dateTime(-1, "23:05"),
    status: "new",
    replies: [],
  },
];

// Duyuruların okunma kayıtları
announcements[0].reads = { "u-v-anadolu": dateTime(-1, "10:00"), "u-c02": dateTime(-1, "12:30"), "u-c09": dateTime(-1, "13:10") };
announcements[1].reads = { "u-crew": dateTime(-5, "20:00"), "u-c06": dateTime(-5, "21:00") };
announcements.forEach((a) => (a.authorName = "Selin Akın"));

export function buildSeed(): SeedData {
  // Her çağrıda taze kopya: bellekteki değişiklikler seed'i bozmasın
  return structuredClone({
    users,
    ranks,
    vessels,
    safeManning,
    crew,
    assignments,
    contracts,
    documents,
    tickets,
    contacts,
    announcements,
    requests,
    notifications,
    seaService,
    expenses,
    ism,
    payrollItems,
    payslips,
    appraisals,
    qms,
    messages,
    complaints,
  });
}
