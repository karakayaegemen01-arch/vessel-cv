// Kontrat PDF'i — şirketin kendi şablonları birebir:
//   1. sayfa: "SEAFARER'S EMPLOYMENT CONTRACT / GEMİADAMI İŞ AKDİ" (KONTRAT ÖRNEĞİ.xlsx)
//   2. sayfadan itibaren: Annex-1 "Belirli Süreli Deniz Hizmet Sözleşmesi" (ANNEX.docx)
// Tüm boş / "……" alanlar personel, gemi, görev ve kontrat bilgilerinden otomatik doldurulur.
// jsPDF saf JS'dir (WebContainers uyumlu). Türkçe karakterler için Noto Sans gömülür.
import type { jsPDF as JsPDF } from "jspdf";
import { COMPANY } from "@/core/config";
import type { Assignment, Contract, CrewDocument, CrewMember, Rank, Vessel } from "@/domain/types";
import { ANNEX } from "./annexTemplate";
import { contractBreakdown, GT_OVERTIME_HOURS } from "./wage";

export interface ContractPdfData {
  contract: Contract;
  crew: CrewMember;
  rank?: Rank;
  vessel?: Vessel;
  documents: CrewDocument[];
  /** Kontrata bağlı görev (katılış tarihi ve limanı buradan) */
  assignment?: Assignment;
  /** Uzatma ise asıl kontrat */
  original?: Contract;
  /** Düzenlenme tarihi (varsayılan: bugün) */
  issueDate?: string;
}

let fontCache: { regular: string; bold: string } | null = null;

async function toBase64(url: string) {
  const buf = await (await fetch(url)).arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

async function setupFonts(doc: JsPDF) {
  if (!fontCache) {
    const [regular, bold] = await Promise.all([toBase64("/fonts/NotoSans-Regular.ttf"), toBase64("/fonts/NotoSans-Bold.ttf")]);
    fontCache = { regular, bold };
  }
  doc.addFileToVFS("NotoSans-Regular.ttf", fontCache.regular);
  doc.addFont("NotoSans-Regular.ttf", "Noto", "normal");
  doc.addFileToVFS("NotoSans-Bold.ttf", fontCache.bold);
  doc.addFont("NotoSans-Bold.ttf", "Noto", "bold");
  doc.setFont("Noto", "normal");
}

/* ------------------------------------------------------------------ */
/* Alan değerleri                                                      */
/* ------------------------------------------------------------------ */

const d = (iso?: string | null) =>
  iso ? new Date(iso.slice(0, 10) + "T00:00:00").toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
const num = (n: number) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const upTr = (s: string) => s.toLocaleUpperCase("tr-TR");
const upEn = (s: string) => s.toLocaleUpperCase("en-US");
// Not: gömülü font alt kümesinde "·", "±", "→" yok; PDF metinlerinde kullanmayın.

const VESSEL_TYPE: Record<string, [string, string]> = {
  bulk_carrier: ["DÖKME YÜK GEMİSİ", "BULK CARRIER"],
  chemical_tanker: ["KİMYASAL / PETROL TANKER", "OIL / CHEMICAL TANKER"],
  container: ["KONTEYNER GEMİSİ", "CONTAINER SHIP"],
  oil_tanker: ["HAM PETROL / ÜRÜN TANKERİ", "OIL / PRODUCT TANKER"],
  general_cargo: ["GENEL KARGO GEMİSİ", "GENERAL CARGO SHIP"],
  lpg_carrier: ["LPG TANKERİ", "LPG CARRIER"],
};
const FLAG: Record<string, [string, string]> = {
  Türkiye: ["TÜRK", "TURKISH"],
  Turkey: ["TÜRK", "TURKISH"],
  Malta: ["MALTA", "MALTA"],
  "Marshall Islands": ["MARŞAL ADALARI", "MARSHALL ISLANDS"],
  Panama: ["PANAMA", "PANAMA"],
  Liberia: ["LİBERYA", "LIBERIA"],
};

export type ContractFields = Record<string, string>;

/** Şablonlardaki tüm yer tutucuların değerleri */
export function contractFields(data: ContractPdfData): ContractFields {
  const { contract: k, crew: c, rank, vessel, assignment: a } = data;
  const id = c.identity ?? {};
  const docOf = (type: string) => data.documents.find((x) => x.type === type);
  const passport = docOf("passport");
  const book = docOf("seamans_book");
  const medical = docOf("medical");
  const coc = data.documents.find((x) => x.type === "coc" && /CoC|Yeterlik/i.test(x.title));
  const w = contractBreakdown(k);
  const cur = k.currency;
  const issue = data.issueDate ?? new Date().toISOString().slice(0, 10);
  const medYears = medical?.expiresAt ? Math.round((new Date(medical.expiresAt).getTime() - new Date(medical.issuedAt).getTime()) / (365.25 * 86_400_000)) : 0;
  const addr = c.address ? `${c.address.line}, ${c.address.district} / ${c.address.city} ${c.address.postalCode}` : c.city;
  const [vtTr, vtEn] = vessel ? (VESSEL_TYPE[vessel.type] ?? [upTr(vessel.type), upEn(vessel.type)]) : ["", ""];
  const [flTr, flEn] = vessel ? (FLAG[vessel.flag] ?? [upTr(vessel.flag), upEn(vessel.flag)]) : ["", ""];
  const regPort = vessel?.portOfRegistry ?? "";
  // Uzatmada katılış = uzatma başlangıcı (personel zaten gemide)
  const joinDate = data.original ? k.startDate : (a?.signOnDate ?? k.startDate);
  const joinPort = data.original ? "Gemide / On board" : (a?.signOnPort ?? "");

  return {
    fullName: `${c.firstName} ${upTr(c.lastName)}`,
    firstName: upTr(c.firstName),
    lastName: upTr(c.lastName),
    fatherName: id.fatherName ?? "",
    birth: [id.birthPlace, d(c.birthDate)].filter(Boolean).join(" - "),
    birthPlace: id.birthPlace ?? "",
    birthDate: d(c.birthDate),
    registry: [id.registryPort, id.registryNo].filter(Boolean).join(" - "),
    qualification: coc ? coc.title.replace(/\s*\/.*$/, "") + (coc.documentNo ? ` (${coc.documentNo})` : "") : rank ? `${rank.name.tr} / ${rank.name.en}` : "",
    sgkNo: id.sgkNo ?? "-",
    nationalId: id.nationalId ?? "",
    address: addr,
    homePhone: id.homePhone ?? "",
    mobilePhone: c.phone,
    nationality: c.nationality === "TR" ? "T.C. / TURKISH" : c.nationality,
    repatriation: id.repatriationPlace ?? c.address?.city ?? c.city,
    bankName: c.bank?.bankName ?? "",
    bankBranch: c.bank?.branch ?? "",
    bankAccount: c.bank?.accountNo ?? "",
    bankIban: c.bank?.iban ?? "",
    advName: c.advanceAccount?.bankName ?? "",
    advBranch: c.advanceAccount?.branch ?? "",
    advAccount: c.advanceAccount?.accountNo ?? "",
    advIban: c.advanceAccount?.iban ?? "",
    medical: medical ? `${d(medical.issuedAt)}${medYears ? ` - ${medYears} yıl / years` : ""}` : "",
    medicalIssued: medical ? d(medical.issuedAt) : "",
    passportNo: passport?.documentNo ?? "",
    passportExpiry: d(passport?.expiresAt),
    bookNo: book?.documentNo ?? "",
    bookExpiry: d(book?.expiresAt),
    vesselName: vessel ? upEn(vessel.name) : "",
    vesselTypeTr: vtTr,
    vesselTypeEn: vtEn,
    flagTr: flTr,
    flagEn: flEn,
    flag: vessel ? upEn(vessel.flag) : "",
    gt: vessel?.grossTonnage ? String(vessel.grossTonnage) : "",
    regPortTr: upTr(regPort),
    regPortEn: upEn(regPort),
    regNo: vessel?.registryNo ?? "",
    imo: vessel?.imoNo ?? "",
    rankTr: rank ? `${upTr(rank.name.tr)} (${rank.code})` : "",
    rankEn: rank ? `${upEn(rank.name.en)} (${rank.code})` : "",
    position: rank ? `${upTr(rank.name.tr)} / ${upEn(rank.name.en)}` : "",
    joinDate: d(joinDate),
    joinPort,
    issueDate: d(issue),
    issuePlace: "İSTANBUL",
    startDate: d(k.startDate),
    endDate: d(k.endDate),
    months: String(k.durationMonths),
    durationTr: `${k.durationMonths} (${k.durationMonths}) Ay  (${d(k.startDate)} - ${d(k.endDate)})`,
    durationEn: `${k.durationMonths} (${k.durationMonths}) Months  (${d(k.startDate)} - ${d(k.endDate)})`,
    cur,
    base: `${num(w.base)} ${cur}`,
    consolidated: `${num(w.consolidated)} ${cur}`,
    total: `${num(w.total)} ${cur}`,
    wBase: num(w.base),
    wOvertime: num(w.overtime),
    wOvertimeRate: num(w.overtimeRate),
    wLeave: num(w.leavePay),
    wLsub: num(w.leaveSubsistence),
    wBonus: num(w.bonus),
    wConsolidated: num(w.consolidated),
    wTotal: num(w.total),
    otHours: String(GT_OVERTIME_HOURS),
    companyName: COMPANY.name,
    companyAddress: COMPANY.address,
  };
}

/* ------------------------------------------------------------------ */
/* 1. sayfa: Excel kontrat formu                                       */
/* ------------------------------------------------------------------ */

// Excel sütun genişlikleri (B..O) ve satır yükseklikleri (pt) — şablondaki değerler
const COLS = "BCDEFGHIJKLMNO".split("");
const COL_W = [9.9, 6.0, 7.3, 6.3, 6.6, 6.3, 10.1, 8.6, 7.4, 2.9, 4.6, 2.1, 11.7, 6.7];
const ROW_H: Record<number, number> = {
  2: 18.75,
  3: 18.75,
  4: 17.25,
  5: 3,
  6: 13.5,
  7: 9.75,
  8: 3,
  9: 9.75,
  10: 13.5,
  11: 6.75,
  12: 9.75,
  13: 2.25,
  14: 9.75,
  15: 4.5,
  16: 10.5,
  17: 9,
  18: 12.75,
  19: 12,
  20: 12.75,
  21: 14.25,
  22: 23.25,
  23: 16.5,
  24: 21,
  25: 12.75,
  26: 3,
  27: 10.5,
  28: 3,
  29: 9,
  30: 9.75,
  31: 10.5,
  32: 10.5,
  33: 10.5,
  34: 10.5,
  35: 9.75,
  36: 4.5,
  37: 12.75,
  38: 1.5,
  39: 30,
  40: 15.75,
  41: 37.5,
  42: 16.5,
  43: 6,
  44: 3,
  45: 10.5,
  46: 12,
  47: 19.5,
  48: 13.9,
  49: 20.25,
  50: 21,
  51: 11.25,
  52: 12.75,
  53: 11.25,
  54: 11.25,
  55: 24,
  56: 22.5,
  57: 18,
  58: 26.45,
  59: 76.9,
};

type Cell = {
  r: string; // "B14:C15"
  text: string;
  /** l: etiket (küçük), v: doldurulan değer (kalın), h: bölüm başlığı, n: sayı, c: madde metni */
  k?: "l" | "v" | "h" | "n" | "c" | "t";
  align?: "left" | "center" | "right";
  border?: boolean;
  size?: number;
};

function formCells(f: ContractFields, extension: boolean): Cell[] {
  const sigEmp = `   Signature of Employer / Date and Place: ${f.issueDate}/ISTANBUL\n   İşverenin İmzası / Tarih ve Yeri: ${f.issueDate}/İSTANBUL`;
  const sigSea = `   Signature of Seafarer / Date and Place: ${f.issueDate}/ISTANBUL\n   Gemiadamının İmzası / Tarih ve Yeri: ${f.issueDate}/İSTANBUL`;
  return [
    { r: "B2:D2", text: "Top Copy -  Seafarer\nİlk Sayfa - Gemiadamına", k: "l", size: 5.5 },
    { r: "B3:D3", text: "2nd Copy - Ship's File\n2. Sayfa - Gemi Dosyası", k: "l", size: 5.5 },
    { r: "B4:D4", text: "3rd Copy - Company File\n3. Sayfa - Şirket Dosyasına", k: "l", size: 5.5 },
    { r: "E3:O3", text: "SEAFARER'S EMPLOYMENT CONTRACT  /   GEMİADAMI İŞ AKDİ", k: "t", align: "center", size: 10.5 },
    ...(extension ? [{ r: "E4:O4", text: "KONTRAT UZATMASI / CONTRACT EXTENSION", k: "h" as const, align: "center" as const, size: 7.5 }] : []),
    { r: "B6:C6", text: "Signed on:", k: "l", border: true },
    { r: "B7:C7", text: "İmza tarihi:", k: "l" },
    { r: "D6:H7", text: f.issueDate, k: "v" },
    { r: "I6:L6", text: "Agreed to be effective from:", k: "l" },
    { r: "I7:L7", text: "Sözleşmenin yürürlülüğe girişi:", k: "l" },
    { r: "M6:O7", text: f.startDate, k: "v" },
    {
      r: "B9:O10",
      text: "This Employment Contract is entered into between the Seafarer and the Owner/Agent of the Ship (hereinafter called the company):\nBu iş sözleşmesi gemiadamı ile geminin sahibi/acentası (bundan böyle şirket olarak anılacaktır) arasında imzalanmıştır:",
      k: "l",
      align: "center",
      border: true,
      size: 6,
    },
    { r: "B11:G12", text: "  THE SEAFARER    /  GEMİADAMI", k: "h" },
    { r: "B14:C15", text: "  Surname /  Soyadı :", k: "l" },
    { r: "D14:H15", text: f.lastName, k: "v" },
    { r: "I14:K15", text: "Given Names /  Adı :", k: "l" },
    { r: "L14:O15", text: f.firstName, k: "v" },
    { r: "B16:D17", text: "  Full home Adress:\n  Açık Ev Adresi :", k: "l" },
    { r: "E16:H17", text: f.address, k: "v" },
    { r: "I16:K16", text: "Home Tel / Ev Telefonu:", k: "l" },
    { r: "L16:O16", text: f.homePhone, k: "v" },
    { r: "I17:K17", text: "Mob. Tel / Cep Telefonu:", k: "l" },
    { r: "L17:O17", text: f.mobilePhone, k: "v" },
    { r: "B18:C19", text: "  Position:\n  Görevi :", k: "l" },
    { r: "D18:H19", text: f.position, k: "v" },
    { r: "I18:K19", text: "Medical Certificate issued:\nSağlık Belgesinin tarihi:", k: "l" },
    { r: "L18:O19", text: f.medicalIssued, k: "v" },
    { r: "B20:E21", text: "  Estimated time of taking up position:\n  Tahmini görev başlangıcı:", k: "l" },
    { r: "F20:H21", text: f.joinDate, k: "v" },
    { r: "I20:K21", text: "Port where position is taken up:\nGemiye katıldığı Liman:", k: "l" },
    { r: "L20:O21", text: f.joinPort, k: "v" },
    { r: "B22:E22", text: "  Seaman's book no/Gemiadamı cüzdan no:", k: "l" },
    { r: "F22:H22", text: f.bookNo, k: "v" },
    { r: "I22:K22", text: "Place of Repatriation/İade Yeri:", k: "l" },
    { r: "L22:O22", text: upTr(f.repatriation), k: "v" },
    { r: "B23:C23", text: "  Nationality/Uyruğu :", k: "l" },
    { r: "D23:H23", text: f.nationality, k: "v" },
    { r: "I23:K23", text: "Passport no/Pasaport no:", k: "l" },
    { r: "L23:O23", text: f.passportNo, k: "v" },
    { r: "B24:C24", text: "  Date of birth:\n  Doğum tarihi:", k: "l" },
    { r: "D24:H24", text: f.birthDate, k: "v" },
    { r: "I24:K24", text: "Place of birth:\nDoğum yeri:", k: "l" },
    { r: "L24:O24", text: upTr(f.birthPlace), k: "v" },
    { r: "B25:G25", text: "  THE EMPLOYER     /  İŞVEREN", k: "h" },
    { r: "B27:C28", text: "  Name:  Adı / Ünvanı :", k: "l" },
    { r: "D27:O28", text: f.companyName, k: "v", align: "center" },
    { r: "B29:C30", text: "  Address:\n  Adresi :", k: "l" },
    { r: "D29:O30", text: f.companyAddress, k: "v", align: "center" },
    { r: "B31:M31", text: "  THE SHIP    /   GEMİ", k: "h" },
    { r: "B32:C33", text: "  Name:\n  Adı :", k: "l" },
    { r: "D32:H33", text: f.vesselName, k: "v" },
    { r: "I32:J33", text: " IMO No:", k: "l" },
    { r: "K32:O33", text: f.imo, k: "v" },
    { r: "B34:C35", text: "  Flag:\n  Bayrağı :", k: "l" },
    { r: "D34:H35", text: f.flag, k: "v" },
    { r: "I34:J35", text: "  Port of Registry:\n  Sicil limanı:", k: "l" },
    { r: "K34:O35", text: f.regPortEn, k: "v" },
    { r: "B37:M37", text: "  TERMS OF THE CONTRACT         /         SÖZLEŞMENİN ŞARTLARI", k: "h" },
    { r: "B39:C39", text: "Period of Employment:\nSözleşme süresi :", k: "l", align: "center" },
    { r: "D39:D39", text: "Basic Wage:\nTaban ücret:", k: "l", align: "center" },
    { r: "E39:E39", text: "48 hr/week\n48 saat/hft", k: "l", align: "center" },
    { r: "F39:G39", text: "Garanteed Overtime Pay:\nGaranti altına alınan\nFazla Mesai Ücreti:", k: "l", align: "center" },
    { r: "H39:I39", text: "GT Overtime Hour:\nGaranti altına alınan Fazla Mesai:", k: "l", align: "center" },
    { r: "J39:L39", text: "Company Bonus:\nŞirket İkramiyesi:", k: "l", align: "center" },
    { r: "M39:O39", text: "Seafarer Cash Monthly Payment:\nAylık Ödenecek Toplam:", k: "l", align: "center" },
    { r: "B40:B40", text: f.months, k: "n", align: "right" },
    { r: "C40:C40", text: "Months\nAy", k: "l", align: "center" },
    { r: "D40:D40", text: f.wBase, k: "n", align: "right" },
    { r: "E40:E40", text: f.cur, k: "n", align: "center" },
    { r: "F40:F40", text: f.wOvertime, k: "n", align: "right" },
    { r: "G40:G40", text: f.cur, k: "n", align: "center" },
    { r: "H40:H40", text: f.otHours, k: "n", align: "right" },
    { r: "I40:I40", text: " Hours\n Saat", k: "l" },
    { r: "J40:K40", text: f.wBonus, k: "n", align: "right" },
    { r: "L40:L40", text: f.cur, k: "n", align: "center" },
    { r: "M40:N40", text: f.wConsolidated, k: "n", align: "right" },
    { r: "O40:O40", text: f.cur, k: "n", align: "center" },
    { r: "B41:C41", text: "Over Time Rate:\nFazla mesai Raici:", k: "l", align: "center" },
    { r: "D41:E41", text: "Leave: (Per month)\nİzin Ücreti (Ay başına):", k: "l", align: "center" },
    { r: "F41:G41", text: "L.Sub (Per Month):\nİzin İstihkakı (Ay Başına):", k: "l", align: "center" },
    { r: "H41:L41", text: "Social Security Contribution\nSosyal Güvenlik Katkı Payı", k: "l", align: "center" },
    { r: "M41:O41", text: "Entitled Payment per month (All Included):\nAylık Toplam Hakediş (Herşey Dahil):", k: "l", align: "center" },
    { r: "B42:B42", text: f.wOvertimeRate, k: "n", align: "right" },
    { r: "C42:C42", text: f.cur, k: "n", align: "center" },
    { r: "D42:D42", text: f.wLeave, k: "n", align: "right" },
    { r: "E42:E42", text: f.cur, k: "n", align: "center" },
    { r: "F42:F42", text: f.wLsub, k: "n", align: "right" },
    { r: "G42:G42", text: f.cur, k: "n", align: "center" },
    { r: "H42:L42", text: " SGK kurumuna ödeniyor.", k: "n", align: "center" },
    { r: "M42:N42", text: f.wTotal, k: "n", align: "right" },
    { r: "O42:O42", text: f.cur, k: "n", align: "center" },
    { r: "B45:O45", text: "1.The period of employment contract may be extended or reduced by 1 month for operational convenience", k: "c" },
    { r: "B46:O46", text: "1.İş bu sözleşme operasyonel uygunluk bakımından 1 ay kısaltılabilir veye uzatılabilir.", k: "c" },
    {
      r: "B47:O47",
      text: "2.The Ship's Articles shall be deemed for all purposes to include the terms of this Contract and the Uniform Annex-1. It shall be duty of the Company to ensure that the Ship's Articles reflect these terms.",
      k: "c",
    },
    {
      r: "B48:O48",
      text: "2. Gemi Kuralları, bu işakdinin ve Annex-1 Sözleşmesinin şartlarına her açıdan uygunluk taşımalıdır. Gemi Kaidelerinin bu şartlara uygunluğunun sağlanması şirketin yükümlülüğüdür.",
      k: "c",
    },
    {
      r: "B49:O49",
      text: "3. This Agreement complies with the following social security protection branches that MLC provides: Medical Care, Sickness Benefit, Employment Injury Benefit, Maternity Benefit, Invalidity Benefit and Survivor's Benefit.",
      k: "c",
    },
    {
      r: "B50:O50",
      text: "3. Bu Sözleşme MLC'nin öngördüğü şu sosyal güvenlik unsurlarını kapsar: Sağlık Yardımları, Hastalık Ödenekleri, İş Kazalarıyla Meslek Hastalıkları Halinde Yapılacak Yardımlar, Analık Yardımları, Malullük Yardımları, Ölüm Yardımları.",
      k: "c",
    },
    {
      r: "B51:O51",
      text: "4.In the case seafarer does not join the vessel or does not travel on time to join the vessel , this employment agreement is rendered null and void.",
      k: "c",
    },
    {
      r: "B52:O52",
      text: "4.Gemiadamı gemiye katılmaması veya gemiye katılmak için zamanında yola çıkmaması halinde, iş bu akid yok hükmündedir ve butlan sayılır",
      k: "c",
    },
    {
      r: "B53:O53",
      text: "5. The seafarer has read,understood and agreed to the terms of employment as identified in the Annex-1 and enters into this contract freely.",
      k: "c",
    },
    {
      r: "B54:O54",
      text: "5. Gemiadamı Annex-1 de belirtilen istihdam koşullarını okumuş,anlamış olup tamamen özgür iradesiyle bu sözleşmeyi kabul ettiğini beyan eder.",
      k: "c",
    },
    {
      r: "B55:O55",
      text: "6. Gemiadamının aylık ücreti, ilgili maaş ayının son günündeki döviz alış ve satış kuru ortalaması esas alınarak Türk Lirası (TL) karşılığı olarak ödenecektir. Ödeme, şirketin belirlediği banka hesabı üzerinden yapılacaktır.",
      k: "c",
    },
    {
      r: "B56:O56",
      text: "6. The seaferer's monthly salary shall be paid in Turkish Lira (TL), calculated based on the average of the exchange rate's buying and selling prices on the last day of the relevant salary month.",
      k: "c",
    },
    { r: "B57:O57", text: "  CONFIRMATION OF THE CONTRACT   /  SÖZLEŞMENİN ONAYI  ( İMZA )", k: "h", align: "center", border: true },
    { r: "B58:H58", text: sigEmp, k: "l", border: true },
    { r: "I58:O58", text: sigSea, k: "l", border: true },
    { r: "B59:H59", text: "", border: true },
    { r: "I59:O59", text: "", border: true },
  ];
}

// Çerçeveli bloklar (Excel'deki kenarlıklar)
const BOXES = ["B6:O7", "B14:O24", "B27:O30", "B32:O35", "B39:O42", "B45:O56"];

function drawContractForm(doc: JsPDF, f: ContractFields, extension: boolean) {
  const left = 10;
  const totalW = 190;
  const unit = totalW / COL_W.reduce((a, b) => a + b, 0);
  const colX: number[] = [];
  COL_W.reduce((x, w, i) => ((colX[i] = x), x + w * unit), left);
  const totalH = Object.values(ROW_H).reduce((a, b) => a + b, 0);
  const vScale = 281 / (totalH * 0.3528);
  const rowY: Record<number, number> = {};
  let y = 8;
  for (let r = 2; r <= 59; r++) {
    rowY[r] = y;
    y += (ROW_H[r] ?? 15) * 0.3528 * vScale;
  }
  rowY[60] = y;
  const rect = (ref: string) => {
    const [a, b] = ref.split(":");
    const c1 = COLS.indexOf(a[0]);
    const c2 = COLS.indexOf(b[0]);
    const r1 = Number(a.slice(1));
    const r2 = Number(b.slice(1));
    const x = colX[c1];
    const x2 = c2 + 1 < COLS.length ? colX[c2 + 1] : left + totalW;
    return { x, y: rowY[r1], w: x2 - x, h: rowY[r2 + 1] - rowY[r1] };
  };

  doc.setDrawColor(0);
  doc.setLineWidth(0.25);
  // Satır çizgileri (form bölümleri)
  for (const ref of BOXES) {
    const b = rect(ref);
    doc.setLineWidth(0.45);
    doc.rect(b.x, b.y, b.w, b.h);
    doc.setLineWidth(0.2);
  }

  for (const c of formCells(f, extension)) {
    const b = rect(c.r);
    const inForm = /^[B-O](1[4-9]|2[0-4]|2[7-9]|30|3[2-5]|39|4[0-2])$/.test(c.r.split(":")[0]);
    if (c.border || inForm) {
      doc.setLineWidth(0.2);
      doc.rect(b.x, b.y, b.w, b.h);
    }
    if (!c.text) continue;
    const kind = c.k ?? "l";
    let size = c.size ?? (kind === "v" ? 8 : kind === "n" ? 8.5 : kind === "h" ? 8 : kind === "c" ? 6.3 : kind === "t" ? 10 : 6);
    doc.setFont("Noto", kind === "v" || kind === "n" || kind === "h" || kind === "t" ? "bold" : "normal");
    const pad = 1;
    let lines: string[] = [];
    // Sığana kadar küçült
    for (;;) {
      doc.setFontSize(size);
      lines = c.text.split("\n").flatMap((l) => doc.splitTextToSize(l, b.w - 2 * pad) as string[]);
      const lh = size * 0.3528 * 1.15;
      if ((lines.length * lh <= b.h - 0.6 && lines.every((l) => doc.getTextWidth(l) <= b.w - 2 * pad + 0.1)) || size <= 4.5) break;
      size -= 0.25;
    }
    const lh = size * 0.3528 * 1.15;
    const blockH = lines.length * lh;
    const topY = kind === "c" ? b.y + lh * 0.85 + 0.2 : b.y + (b.h - blockH) / 2 + lh * 0.8;
    doc.setTextColor(0, 0, 0);
    lines.forEach((l, i) => {
      const ty = topY + i * lh;
      if (c.align === "center") doc.text(l, b.x + b.w / 2, ty, { align: "center" });
      else if (c.align === "right") doc.text(l, b.x + b.w - pad, ty, { align: "right" });
      else doc.text(l, b.x + pad, ty);
    });
  }
}

/* ------------------------------------------------------------------ */
/* Annex-1                                                             */
/* ------------------------------------------------------------------ */

function fill(text: string, f: ContractFields): [string, boolean][] {
  // {{alan}} → kalın değer
  const out: [string, boolean][] = [];
  let last = 0;
  for (const m of text.matchAll(/{{(\w+)}}/g)) {
    if (m.index! > last) out.push([text.slice(last, m.index), false]);
    out.push([f[m[1]] || "-", true]);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push([text.slice(last), false]);
  return out;
}

function drawAnnex(doc: JsPDF, f: ContractFields) {
  const L = 20;
  const R = 190;
  const TOP = 16;
  const BOTTOM = 283;
  let page = 1;
  let y = TOP;

  const footer = () => {
    doc.setFont("Noto", "normal");
    doc.setFontSize(8);
    doc.setTextColor(0);
    doc.text(String(page), 105, 289, { align: "center" });
  };
  const newPage = () => {
    footer();
    doc.addPage();
    page += 1;
    y = TOP;
  };
  const ensure = (h: number) => {
    if (y + h > BOTTOM) newPage();
  };

  /** Kalın/normal parçalardan oluşan paragrafı satırlara bölüp yazar */
  const para = (segs: [string, boolean][], x: number, width: number, size: number, lineH: number, justify = true) => {
    doc.setFontSize(size);
    // Kelimelere ayır (kalınlık bilgisini koruyarak)
    // g: önceki kelimeye boşluksuz yapışık (ör. doldurulan değerden sonra gelen nokta)
    const words: { w: string; b: boolean; nl?: boolean; g?: boolean }[] = [];
    let prevSpace = true;
    for (const [text, b] of segs) {
      const startsGlued = !prevSpace && !/^\s/.test(text);
      prevSpace = /\s$/.test(text) || text === "";
      text.split(/(\n)/).forEach((part, pi) => {
        if (part === "\n") words.push({ w: "", b, nl: true });
        else
          part.split(/( +)/).forEach((w, i) => {
            if (!w || /^ +$/.test(w)) return;
            words.push({ w, b, g: startsGlued && pi === 0 && i === 0 && words.length > 0 && !words[words.length - 1].nl });
          });
      });
    }
    const width_ = (w: string, b: boolean) => {
      doc.setFont("Noto", b ? "bold" : "normal");
      return doc.getTextWidth(w);
    };
    doc.setFont("Noto", "normal");
    const space = doc.getTextWidth(" ");
    let line: typeof words = [];
    let lw = 0;
    const flush = (last: boolean) => {
      ensure(lineH);
      const natural = line.reduce((s, w) => s + width_(w.w, w.b), 0);
      const gaps = line.filter((w, i) => i > 0 && !w.g).length;
      const extra = justify && !last && gaps > 0 ? (width - natural - gaps * space) / gaps : 0;
      let cx = x;
      line.forEach((w, i) => {
        if (i > 0 && !w.g) cx += space + Math.max(0, Math.min(extra, 3));
        doc.setFont("Noto", w.b ? "bold" : "normal");
        doc.text(w.w, cx, y);
        cx += width_(w.w, w.b);
      });
      y += lineH;
      line = [];
      lw = 0;
    };
    for (const w of words) {
      if (w.nl) {
        if (line.length) flush(true);
        continue;
      }
      const ww = width_(w.w, w.b);
      if (line.length && lw + space + ww > width) flush(false);
      line.push(w);
      lw += (line.length > 1 && !w.g ? space : 0) + ww;
    }
    if (line.length) flush(true);
  };

  doc.setTextColor(0);
  for (const blk of ANNEX) {
    const raw =
      typeof blk.s === "string" ? fill(blk.s, f) : (blk.s ?? []).flatMap(([t, b]) => fill(t, f).map(([x, bb]) => [x, bb || b === 1] as [string, boolean]));
    switch (blk.t) {
      case "gap":
        y += 1.6;
        break;
      case "title":
        ensure(8);
        doc.setFont("Noto", "bold");
        doc.setFontSize(9.5);
        doc.text(raw.map((s) => s[0]).join(""), 105, y + 2, { align: "center" });
        doc.setLineWidth(0.2);
        y += 6;
        break;
      case "h": {
        ensure(10);
        y += 1.5;
        doc.setFont("Noto", "bold");
        doc.setFontSize(8.2);
        doc.text(raw.map((s) => s[0]).join(""), L, y);
        y += 5;
        break;
      }
      case "h2": {
        ensure(7);
        doc.setFont("Noto", "bold");
        doc.setFontSize(7.8);
        doc.text((blk.m ? blk.m + " " : "") + raw.map((s) => s[0]).join(""), L, y);
        y += 4.6;
        break;
      }
      case "sig": {
        ensure(8);
        const [a, b] = raw
          .map((s) => s[0])
          .join("")
          .split("|");
        doc.setFont("Noto", "bold");
        doc.setFontSize(8.2);
        doc.text(a, L + 10, y);
        doc.text(b, R - 45, y);
        y += 4.5;
        break;
      }
      default: {
        const indent = blk.m ? 5 : blk.i ? 4 : 0;
        // Onay cümlesi imza satırlarıyla aynı sayfada kalsın
        ensure(typeof blk.s === "string" && blk.s.startsWith("Bu sözleşmenin içeriğini") ? 30 : 4);
        if (blk.m) {
          doc.setFont("Noto", "normal");
          doc.setFontSize(7.5);
          doc.text(blk.m, L, y);
        }
        para(raw, L + indent, R - L - indent, 7.5, 3.28, !blk.m || raw.reduce((s, [t]) => s + t.length, 0) > 140);
        y += 1.0;
      }
    }
  }
  footer();
}

/* ------------------------------------------------------------------ */

export function contractFileName(data: ContractPdfData) {
  // Dosya adında Türkçe karakter olmasın (bazı tarayıcılar indirmede adı bozuyor)
  const ascii = (x: string) =>
    x
      .replace(/ı/g, "i")
      .replace(/İ/g, "I")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9-]+/g, "-");
  const n = ascii(`${data.crew.firstName}-${data.crew.lastName}`);
  return `${data.original ? "Kontrat-Uzatma" : "Kontrat"}-${n}-${data.contract.startDate}.pdf`;
}

export async function buildContractPdf(data: ContractPdfData): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  await setupFonts(doc);
  const f = contractFields(data);
  doc.setProperties({ title: `Kontrat - ${data.crew.firstName} ${data.crew.lastName}`, author: COMPANY.name });
  drawContractForm(doc, f, !!data.original);
  doc.addPage();
  drawAnnex(doc, f);
  return doc.output("blob");
}

/** PDF'i indirir */
export async function openContractPdf(data: ContractPdfData) {
  const blob = await buildContractPdf(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = contractFileName(data);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
