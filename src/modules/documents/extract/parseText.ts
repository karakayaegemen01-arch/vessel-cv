// Belge metninden (PDF metni veya fotoğraf OCR çıktısı) alanları kurallarla çıkarır.
// Pasaportta MRZ (alt iki satır) kontrol haneleriyle okunur; diğer belgelerde etiketli tarih / numara aranır.
// Saf TypeScript: hem tarayıcıda hem sunucuda çalışır.
import type { DocumentTypeCode } from "@/domain/types";
import type { ExtractedDocument } from "./types";

const TR_UP = (s: string) => s.toLocaleUpperCase("tr-TR");
const ascii = (s: string) => TR_UP(s).replace(/İ/g, "I").replace(/Ş/g, "S").replace(/Ğ/g, "G").replace(/Ü/g, "U").replace(/Ö/g, "O").replace(/Ç/g, "C");

const MONTHS: Record<string, number> = {
  JAN: 1,
  OCA: 1,
  FEB: 2,
  SUB: 2,
  MAR: 3,
  APR: 4,
  NIS: 4,
  MAY: 5,
  JUN: 6,
  HAZ: 6,
  JUL: 7,
  TEM: 7,
  AUG: 8,
  AGU: 8,
  AGT: 8,
  SEP: 9,
  EYL: 9,
  OCT: 10,
  EKI: 10,
  NOV: 11,
  KAS: 11,
  DEC: 12,
  ARA: 12,
};

function iso(y: number, m: number, d: number) {
  if (y < 100) y += y > 60 ? 1900 : 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1930 || y > 2100) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

interface FoundDate {
  iso: string;
  index: number;
}

/** Metindeki tüm tarihleri bulur: 13.03.2026, 13/03/2026, 2026-03-13, 13 MAR 2026, 13 Mart 2026 */
export function findDates(text: string): FoundDate[] {
  const t = ascii(text);
  const out: FoundDate[] = [];
  const push = (v: string | null, index: number) => v && out.push({ iso: v, index });
  for (const m of t.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g)) push(iso(+m[3], +m[2], +m[1]), m.index!);
  for (const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) push(iso(+m[1], +m[2], +m[3]), m.index!);
  for (const m of t.matchAll(/\b(\d{1,2})\s*([A-Z]{3})[A-Z]*\.?\s*[/ ]?\s*(?:[A-Z]{3}\s+)?(\d{4})\b/g)) {
    const mo = MONTHS[m[2]];
    if (mo) push(iso(+m[3], mo, +m[1]), m.index!);
  }
  return out.sort((a, b) => a.index - b.index);
}

/** Etiketten sonraki ilk tarih (aynı satırda veya hemen sonra) */
function dateAfter(text: string, dates: FoundDate[], labels: RegExp, within = 80): string | undefined {
  const t = ascii(text);
  for (const m of t.matchAll(new RegExp(labels.source, "g"))) {
    const d = dates.find((x) => x.index >= m.index! && x.index - m.index! < within);
    if (d) return d.iso;
  }
  return undefined;
}

// ---------- MRZ (TD3, pasaport) ----------

function mrzCheck(s: string) {
  const w = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const v = c === "<" ? 0 : /\d/.test(c) ? +c : c.charCodeAt(0) - 55;
    sum += v * w[i % 3];
  }
  return String(sum % 10);
}

function mrzDate(s: string, future: boolean) {
  const yy = +s.slice(0, 2);
  const now = new Date().getFullYear() % 100;
  const y = future ? 2000 + yy : yy > now ? 1900 + yy : 2000 + yy;
  return iso(y, +s.slice(2, 4), +s.slice(4, 6));
}

/** Pasaport alt satırlarını okur. OCR'da sık karışan karakterler düzeltilir; kontrol haneleri tutmayan alanlar "low" olur. */
export function parseMrz(text: string): ExtractedDocument | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, "").replace(/[«‹]/g, "<").toUpperCase())
    .filter((l) => l.length >= 40);
  const i = lines.findIndex((l) => /^P[A-Z<][A-Z<]{3}/.test(l));
  if (i < 0 || !lines[i + 1]) return null;
  const l1 = lines[i].padEnd(44, "<").slice(0, 44);
  // İkinci satırda rakam olması gereken yerlerde O→0, I→1 düzeltmesi
  const raw2 = lines[i + 1].padEnd(44, "<").slice(0, 44);
  const fixDigits = (s: string) => s.replace(/O/g, "0").replace(/[IL]/g, "1").replace(/S/g, "5").replace(/B/g, "8");
  const l2 = raw2.slice(0, 10) + raw2.slice(10, 13) + fixDigits(raw2.slice(13, 20)) + raw2[20] + fixDigits(raw2.slice(21, 28)) + raw2.slice(28);

  const low: string[] = [];
  const names = l1.slice(5).split("<<");
  const surname = names[0].replace(/</g, " ").trim();
  const givenNames = (names[1] ?? "").replace(/</g, " ").trim();
  const docNo = l2.slice(0, 9).replace(/</g, "");
  if (mrzCheck(l2.slice(0, 9)) !== l2[9]) low.push("documentNo");
  const nationality = l2.slice(10, 13).replace(/</g, "");
  const birth = mrzDate(l2.slice(13, 19), false);
  if (mrzCheck(l2.slice(13, 19)) !== l2[19]) low.push("person.birthDate");
  const sex = l2[20];
  const expiry = mrzDate(l2.slice(21, 27), true);
  if (mrzCheck(l2.slice(21, 27)) !== l2[27]) low.push("expiresAt");
  const personal = l2.slice(28, 42).replace(/</g, "");

  const result: ExtractedDocument = {
    source: "mrz",
    type: "passport",
    title: "Pasaport / Passport",
    documentNo: docNo,
    expiresAt: expiry ?? undefined,
    issuingAuthority: l1.slice(2, 5) === "TUR" ? "T.C. İçişleri Bakanlığı" : undefined,
    person: { surname, givenNames, birthDate: birth ?? undefined, nationality, sex: sex === "<" ? undefined : sex },
    identity: /^\d{11}$/.test(personal) ? { nationalId: personal } : undefined,
    low,
  };
  // Pasaport veriliş tarihi MRZ'de yok: metinden etiketle bulunursa alınır, yoksa geçerlilikten 10 yıl geri tahmin edilir
  const dates = findDates(text);
  const issued = dateAfter(text, dates, /(VERILIS|DATE OF ISSUE|ISSUE)/);
  if (issued) result.issuedAt = issued;
  else if (expiry) {
    result.issuedAt = `${+expiry.slice(0, 4) - 10}${expiry.slice(4)}`;
    low.push("issuedAt");
  }
  return result;
}

// ---------- Belge türü ----------

const STCW_TITLES: [RegExp, string][] = [
  [/BASIC SAFETY|TEMEL GUVENLIK/, "STCW A-VI/1 Basic Safety Training"],
  [/ADVANCED FIRE|ILERI YANGIN/, "STCW A-VI/3 Advanced Fire Fighting"],
  [/SURVIVAL CRAFT|CANKURTARMA/, "STCW A-VI/2-1 Proficiency in Survival Craft and Rescue Boats"],
  [/MEDICAL FIRST AID|TIBBI ILK YARDIM/, "STCW A-VI/4-1 Medical First Aid"],
  [/MEDICAL CARE|TIBBI BAKIM/, "STCW A-VI/4-2 Medical Care"],
  [/SECURITY AWARENESS|SECURITY DUTIES|GUVENLIK FARKINDALIK|GUVENLIK GOREV/, "STCW A-VI/6 Security Awareness / Duties"],
  [/SHIP SECURITY OFFICER|GEMI GUVENLIK ZABITI/, "STCW A-VI/5 Ship Security Officer"],
  [/GMDSS|GOC/, "GMDSS General Operator's Certificate (GOC)"],
  [/ECDIS/, "STCW ECDIS Training"],
  [/BRIDGE RESOURCE|KOPRUSTU KAYNAK/, "STCW Bridge Resource Management"],
  [/ENGINE ROOM RESOURCE|MAKINE DAIRESI KAYNAK/, "STCW Engine Room Resource Management"],
  [/TANKER|OIL AND CHEMICAL|PETROL VE KIMYASAL/, "STCW A-V/1 Oil and Chemical Tanker Cargo Operations"],
];

export function detectType(text: string): { type?: DocumentTypeCode; title?: string } {
  const t = ascii(text);
  if (/P<[A-Z<]{3}/.test(t.replace(/\s/g, "")) || /\bPASAPORT\b|\bPASSPORT\b/.test(t)) return { type: "passport", title: "Pasaport / Passport" };
  if (/GEMIADAMI CUZDANI|SEAMAN'?S BOOK|SEAFARER'?S (IDENTITY|BOOK)|DISCHARGE BOOK/.test(t))
    return { type: "seamans_book", title: "Gemiadamı Cüzdanı / Seaman's Book" };
  if (/SAGLIK RAPORU|MEDICAL CERTIFICATE|MEDICAL FITNESS|FIT FOR (SEA|DUTY)/.test(t))
    return { type: "medical", title: "Gemiadamı Sağlık Raporu / Medical Certificate" };
  if (/YETERLIK BELGESI|CERTIFICATE OF COMPETENCY|\bCOC\b|ENDORSEMENT/.test(t)) return { type: "coc", title: "Yeterlik Belgesi / Certificate of Competency" };
  const stcw = STCW_TITLES.find(([re]) => re.test(t));
  if (stcw || /STCW|EGITIM SERTIFIKASI|TRAINING CERTIFICATE|CERTIFICATE OF PROFICIENCY/.test(t))
    return { type: "stcw", title: stcw?.[1] ?? "STCW Sertifikası" };
  if (/YERLESIM YERI|IKAMETGAH|RESIDENCE/.test(t)) return { type: "residence", title: "Yerleşim Yeri Belgesi (e-Devlet)" };
  return {};
}

const AUTHORITY: [RegExp, string][] = [
  [/LIMAN BASKANLIGI/, "Liman Başkanlığı"],
  [/ULASTIRMA VE ALTYAPI|MINISTRY OF TRANSPORT/, "T.C. Ulaştırma ve Altyapı Bakanlığı"],
  [/ICISLERI|MINISTRY OF INTERIOR/, "T.C. İçişleri Bakanlığı"],
  [/HASTANE|HOSPITAL/, "Liman Başkanlığı Yetkili Hastane"],
  [/E-DEVLET|NUFUS VE VATANDASLIK/, "e-Devlet / Nüfus ve Vatandaşlık İşleri"],
];

/** MRZ olmayan belgeler ve pasaportta ek bilgiler için kural tabanlı okuma */
export function parseDocumentText(text: string): ExtractedDocument {
  const mrz = parseMrz(text);
  if (mrz) return mrz;

  const t = ascii(text);
  const low: string[] = [];
  const { type, title } = detectType(text);
  const dates = findDates(text);
  const birth = dateAfter(text, dates, /(DOGUM TARIHI|DATE OF BIRTH|BIRTH DATE)/, 40);
  let issuedAt = dateAfter(text, dates, /(VERILIS|VERILDIGI|DUZENLEME|DATE OF ISSUE|ISSUED ON|ISSUE DATE)/);
  let expiresAt: string | null | undefined = dateAfter(
    text,
    dates,
    /(GECERLILIK|SON GECERLILIK|GECERLI OLDUGU|EXPIRY|EXPIRES|EXPIRATION|VALID UNTIL|VALID TILL|DATE OF EXPIRY)/,
  );
  const others = dates.map((d) => d.iso).filter((d) => d !== birth);
  if (!issuedAt && others.length) {
    issuedAt = [...others].sort()[0];
    low.push("issuedAt");
  }
  if (!expiresAt && others.length > 1) {
    expiresAt = [...others].sort().at(-1);
    low.push("expiresAt");
  }
  if (type === "residence" && !expiresAt) expiresAt = null;

  // Belge numarası: etiketten sonraki, içinde rakam olan ilk kelime
  let documentNo: string | undefined;
  const noMatch = t.match(
    /(?:BELGE|SERTIFIKA|CERTIFICATE|RAPOR|CUZDAN|BOOK|DOCUMENT|SERI|KAYIT|REG(?:ISTRATION)?)\s*(?:NO|NUMARASI|NUMBER|NR)\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9/-]{3,})/,
  );
  if (noMatch && /\d/.test(noMatch[1])) documentNo = noMatch[1];
  else {
    const generic = t.match(/\bNO\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9/-]{4,})/);
    if (generic && /\d/.test(generic[1])) {
      documentNo = generic[1];
      low.push("documentNo");
    }
  }

  const authority = AUTHORITY.find(([re]) => re.test(t))?.[1];
  if (!authority) low.push("issuingAuthority");

  // Gemiadamı cüzdanı: sicil limanı ve numarası profile işlenir
  const identity: ExtractedDocument["identity"] = {};
  const regPort = t.match(/SICIL(?:I)? LIMANI\s*[:/]?\s*([A-Z]{3,})/);
  const regNo = t.match(/SICIL (?:NO|NUMARASI)\s*[:/]?\s*([A-Z0-9/-]{2,})/);
  if (regPort) identity.registryPort = regPort[1].charAt(0) + regPort[1].slice(1).toLocaleLowerCase("tr-TR");
  if (regNo) identity.registryNo = regNo[1];
  const tc = t.match(/(?:T\.?C\.? KIMLIK|KIMLIK) NO\s*[:/]?\s*(\d{11})/);
  if (tc) identity.nationalId = tc[1];
  const father = t.match(/BABA ADI\s*[:/]?\s*([A-Z]{2,})/);
  if (father) identity.fatherName = father[1].charAt(0) + father[1].slice(1).toLocaleLowerCase("tr-TR");
  const place = t.match(/DOGUM YERI\s*[:/]?\s*([A-Z]{3,})/);
  if (place) identity.birthPlace = place[1].charAt(0) + place[1].slice(1).toLocaleLowerCase("tr-TR");

  if (!type) low.push("type");
  return {
    source: "text",
    type,
    title,
    documentNo,
    issuedAt,
    expiresAt,
    issuingAuthority: authority,
    person: birth ? { birthDate: birth } : undefined,
    identity: Object.keys(identity).length ? identity : undefined,
    low,
  };
}

/** Kaç alan dolduruldu (kullanıcıya özet için) */
export function filledCount(x: ExtractedDocument) {
  return [x.type, x.documentNo, x.issuedAt, x.expiresAt, x.issuingAuthority].filter((v) => v !== undefined && v !== "").length;
}
