// Uçak bileti PDF'inden PNR, uçuş no, havalimanları, tarih/saat, ücret ve yolcu adını okur.
// Metin çıkarma: unpdf (saf JS pdf.js, native bağımlılık yok). Faz 4'te AI okuyucu ile güçlendirilecek.

export interface ParsedTicket {
  pnr?: string;
  airline?: string;
  flightNo?: string;
  fromAirport?: string;
  toAirport?: string;
  departure?: string; // YYYY-MM-DDTHH:mm (datetime-local)
  arrival?: string;
  price?: number;
  currency?: "EUR" | "USD" | "TRY";
  passenger?: string;
  /** Okunan alan sayısı */
  found: number;
}

const AIRLINES: Record<string, string> = {
  TK: "Turkish Airlines",
  PC: "Pegasus",
  XQ: "SunExpress",
  AJ: "AJet",
  LH: "Lufthansa",
  KL: "KLM",
  AF: "Air France",
  BA: "British Airways",
  EK: "Emirates",
  QR: "Qatar Airways",
  EY: "Etihad",
  LX: "Swiss",
  OS: "Austrian",
  AZ: "ITA Airways",
  IB: "Iberia",
  LA: "LATAM",
  SQ: "Singapore Airlines",
  KE: "Korean Air",
  UA: "United",
  DL: "Delta",
  AA: "American Airlines",
};

const MONTHS: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
  OCA: 1,
  ŞUB: 2,
  SUB: 2,
  NIS: 4,
  MAY_TR: 5,
  HAZ: 6,
  TEM: 7,
  AĞU: 8,
  AGU: 8,
  EYL: 9,
  EKI: 10,
  EKİ: 10,
  KAS: 11,
  ARA: 12,
};

const pad = (n: number) => String(n).padStart(2, "0");

function monthOf(token: string) {
  const k = token.slice(0, 3).toUpperCase();
  return MONTHS[k] ?? (k === "MAR" ? 3 : undefined);
}

function fullYear(y: string) {
  const n = Number(y);
  return y.length === 2 ? 2000 + n : n;
}

/** Metindeki tarih + saat çiftlerini sırasıyla bulur */
function findDateTimes(text: string, ref?: { y: number; m: number; d: number }): string[] {
  const out: { at: number; value: string }[] = [];
  // Yılı yazmayan biletler (ör. THY: "13-03 02:05", GDS: "13MAR 0205") için yıl düzenlenme tarihinden alınır;
  // düzenlenme tarihinden önceki bir gün çıkarsa ertesi yıl kabul edilir.
  const now = new Date();
  const base = ref ?? { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  const yearFor = (mo: number, day: number) => (mo < base.m || (mo === base.m && day < base.d) ? base.y + 1 : base.y);
  const time = String.raw`(\d{1,2})[:.](\d{2})`;
  const patterns: [RegExp, (m: RegExpExecArray) => [number, number, number] | null][] = [
    // 25.12.2026 09:30  |  25/12/2026 09:30
    [new RegExp(String.raw`\b(\d{1,2})[./](\d{1,2})[./](\d{2,4})\b[^\d]{0,25}?` + time, "g"), (m) => [fullYear(m[3]), Number(m[2]), Number(m[1])]],
    // 2026-12-25 09:30 | 2026-12-25T09:30
    [new RegExp(String.raw`\b(\d{4})-(\d{2})-(\d{2})[T\s][^\d]{0,5}?` + time, "g"), (m) => [Number(m[1]), Number(m[2]), Number(m[3])]],
    // 25 Dec 2026 09:30 | 25DEC26 0930 | 25 Aralık 2026 09:30
    [
      new RegExp(String.raw`\b(\d{1,2})\s?([A-Za-zÇĞİÖŞÜçğıöşü]{3,9})\s?(\d{2,4})\b[^\d]{0,25}?` + time, "g"),
      (m) => {
        const mo = monthOf(m[2]);
        return mo ? [fullYear(m[3]), mo, Number(m[1])] : null;
      },
    ],
    // 13-03 02:05 (gün-ay, yıl yok)
    [new RegExp(String.raw`\b(\d{1,2})-(\d{1,2})\s+` + time, "g"), (m) => [yearFor(Number(m[2]), Number(m[1])), Number(m[2]), Number(m[1])]],
    // 13MAR 0205 | 13MAR 02:05 (yıl yok)
    [
      /\b(\d{1,2})([A-Z]{3})\s+(\d{2})[:.]?(\d{2})\b/g,
      (m) => {
        const mo = monthOf(m[2]);
        return mo ? [yearFor(mo, Number(m[1])), mo, Number(m[1])] : null;
      },
    ],
  ];
  for (const [re, toDate] of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const d = toDate(m);
      if (!d) continue;
      const [y, mo, day] = d;
      const hh = Number(m[m.length - 2]);
      const mm = Number(m[m.length - 1]);
      if (mo < 1 || mo > 12 || day < 1 || day > 31 || hh > 23 || mm > 59) continue;
      out.push({ at: m.index, value: `${y}-${pad(mo)}-${pad(day)}T${pad(hh)}:${pad(mm)}` });
    }
  }
  return out
    .sort((a, b) => a.at - b.at)
    .map((x) => x.value)
    .filter((v, i, arr) => arr.indexOf(v) === i);
}

export function parseTicketText(raw: string, crewNames: { id: string; first: string; last: string }[] = []): ParsedTicket & { crewId?: string } {
  const text = raw.replace(/\s+/g, " ");
  const up = text.toUpperCase();
  const r: ParsedTicket & { crewId?: string } = { found: 0 };

  const NOT_CODES = new Set(["PNR", "MR", "MRS", "MS", "EUR", "USD", "TRY", "TL", "PAX", "TKT", "NO", "REF", "CODE", "KODU"]);
  const pnrRe =
    /(?:PNR|BOOKING\s*(?:REFERENCE|REF|CODE)|RESERVATION\s*(?:CODE|NO)|REZERVASYON\s*(?:KODU|NO)|CONFIRMATION(?:\s*NO)?)(?:\s*\((?:PNR)\))?\s*[:#]?\s*([A-Z0-9]{6})\b/g;
  for (const m of up.matchAll(pnrRe)) {
    if (!NOT_CODES.has(m[1]) && !/^(ERENCE|NUMBER)$/.test(m[1])) {
      r.pnr = m[1];
      break;
    }
  }

  const flight = /\b(TK|PC|XQ|AJ|LH|KL|AF|BA|EK|QR|EY|LX|OS|AZ|IB|LA|SQ|KE|UA|DL|AA)\s?(\d{1,4})\b/.exec(up);
  if (flight) {
    r.flightNo = `${flight[1]}${flight[2]}`;
    r.airline = AIRLINES[flight[1]];
  }

  const NOT_AIRPORTS = new Set([...NOT_CODES, "DAY", "MON", "DEP", "ARR", "NVB", "NVA", "CLS", "BAG", "TAX", "FEE", "YOL", "THE", "AND"]);
  // 1) ŞEHİR/IATA (THY): "ISTANBUL/IST", "HEYDAR/GYD"
  const cityIata = Array.from(up.matchAll(/(?:^|\s)[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ.]{2,30}\/([A-Z]{3})(?=\s|$)/g))
    .map((m) => m[1])
    .filter((c) => !NOT_AIRPORTS.has(c));
  // 2) Parantez içi: "Istanbul (IST)"
  const parens = Array.from(up.matchAll(/\(([A-Z]{3})\)/g))
    .map((m) => m[1])
    .filter((c) => !NOT_AIRPORTS.has(c));
  // 3) IST - AMS
  const route = Array.from(up.matchAll(/\b([A-Z]{3})\s*(?:-|–|>|\/|TO)\s*([A-Z]{3})\b/g)).find((m) => !NOT_AIRPORTS.has(m[1]) && !NOT_AIRPORTS.has(m[2]));
  const list = cityIata.length >= 2 ? cityIata : parens.length >= 2 ? parens : null;
  if (list) {
    r.fromAirport = list[0];
    r.toAirport = list[list.length - 1];
  } else if (route) {
    r.fromAirport = route[1];
    r.toAirport = route[2];
  }

  // Düzenlenme tarihi (yılsız tarihler için): "10MAR26", "10MART26", "Issue Date : 10.03.2026"
  let ref: { y: number; m: number; d: number } | undefined;
  const issue = /(?:ISSUE DATE|DÜZENLENDİĞİ TARİH|DATE OF ISSUE)[^0-9]{0,12}(\d{1,2})([A-ZÇĞİÖŞÜ]{3,4})(\d{2})\b/.exec(up);
  if (issue && monthOf(issue[2])) ref = { y: fullYear(issue[3]), m: monthOf(issue[2])!, d: Number(issue[1]) };
  const issueNum = !ref && /(?:ISSUE DATE|DÜZENLENDİĞİ TARİH|DATE OF ISSUE)[^0-9]{0,12}(\d{1,2})[./](\d{1,2})[./](\d{2,4})/.exec(up);
  if (issueNum) ref = { y: fullYear(issueNum[3]), m: Number(issueNum[2]), d: Number(issueNum[1]) };
  // Düzenlenme tarihinin kendisi uçuş tarihi sanılmasın
  const dts = findDateTimes(text.replace(/(Issue Date|Düzenlendiği Tarih|Date of Issue)[^\n]{0,40}/gi, " "), ref);
  if (dts[0]) r.departure = dts[0];
  if (dts.length > 1) r.arrival = dts[dts.length - 1 - (dts.length % 2 === 0 ? 0 : 1)] ?? dts[1];

  const priceRe = (label: string) => new RegExp(`(?:${label})[^0-9€$₺]{0,25}?(EUR|USD|TRY|TL|€|\\$|₺)?\\s?(\\d[\\d.,]*)\\s?(EUR|USD|TRY|TL|€|\\$|₺)?`).exec(up);
  const price = priceRe("GRAND TOTAL|TOTAL|TOPLAM|GENEL TOPLAM") ?? priceRe("FARE|ÜCRET|UCRET|AMOUNT|TUTAR");
  if (price) {
    const cur = (price[1] ?? price[3] ?? "").replace("€", "EUR").replace("$", "USD").replace("₺", "TRY").replace("TL", "TRY");
    let num = price[2];
    // 1.234,56 → 1234.56 · 1,234.56 → 1234.56
    if (/,\d{2}$/.test(num)) num = num.replace(/\./g, "").replace(",", ".");
    else num = num.replace(/,/g, "");
    const value = Number(num);
    if (!Number.isNaN(value) && value > 0) {
      r.price = value;
      if (cur === "EUR" || cur === "USD" || cur === "TRY") r.currency = cur;
    }
  }

  const ascii = (s: string) =>
    s.toUpperCase().replace(/İ/g, "I").replace(/Ş/g, "S").replace(/Ğ/g, "G").replace(/Ü/g, "U").replace(/Ö/g, "O").replace(/Ç/g, "C").replace(/I/g, "I");
  const asciiText = ascii(text);
  const hit = crewNames.find((c) => asciiText.includes(ascii(c.last)) && asciiText.includes(ascii(c.first)));
  if (hit) {
    r.crewId = hit.id;
    r.passenger = `${hit.first} ${hit.last}`;
  }

  r.found = [r.pnr, r.flightNo, r.fromAirport, r.toAirport, r.departure, r.arrival, r.price, r.passenger].filter(Boolean).length;
  return r;
}

/** PDF dosyasının metnini çıkarır (tarayıcıda) */
export async function extractPdfText(file: Blob): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : text;
}
