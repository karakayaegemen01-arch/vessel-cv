// Masraf fişi / fatura metninden tarih, genel toplam, para birimi ve masraf türünü kurallarla çıkarır.
// Metin PDF'ten ya da fotoğraftan OCR ile gelir. Yapay zekâ varsa önce o kullanılır (bkz. readReceipt.ts).
import type { ExpenseCategory, TravelExpense } from "@/domain/types";
import { findDates } from "@/modules/documents/extract/parseText";

export interface ParsedReceipt {
  source: "ai" | "text";
  category?: ExpenseCategory;
  date?: string;
  amount?: number;
  currency?: TravelExpense["currency"];
  vendor?: string;
  low: string[];
}

const ascii = (s: string) =>
  s.toLocaleUpperCase("tr-TR").replace(/İ/g, "I").replace(/Ş/g, "S").replace(/Ğ/g, "G").replace(/Ü/g, "U").replace(/Ö/g, "O").replace(/Ç/g, "C");

/** "1.234,56" / "1,234.56" / "1234.56" / "*1.250,00" → sayı */
export function parseAmount(raw: string): number | undefined {
  let n = raw.replace(/[*\s]/g, "");
  if (/,\d{2}$/.test(n)) n = n.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{2}$/.test(n)) n = n.replace(/,/g, "");
  else n = n.replace(/[.,]/g, "");
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? v : undefined;
}

const CURRENCY: [RegExp, TravelExpense["currency"]][] = [
  [/₺|\bTL\b|\bTRY\b/, "TRY"],
  [/€|\bEUR\b|\bEURO\b/, "EUR"],
  [/\$|\bUSD\b/, "USD"],
];

const CATEGORY: [RegExp, ExpenseCategory][] = [
  [/HOTEL|OTEL|KONAKLAMA|ACCOMMODATION|ROOM|ODA/, "hotel"],
  [/BAGAJ|BAGGAGE|EXCESS/, "baggage"],
  [/VIZE|VISA/, "visa"],
  [/TAKSI|TAXI|TRANSFER|UBER|TREN|TRAIN|OTOBUS|BUS|METRO|SHUTTLE/, "transfer"],
  [/RESTORAN|RESTAURANT|LOKANTA|CAFE|KAFE|YEMEK|MEAL|FOOD|BURGER|PIZZA/, "meal"],
];

const NUM = String.raw`(\*?\d{1,3}(?:[.,\s]\d{3})*(?:[.,]\d{2})?|\*?\d+(?:[.,]\d{2})?)`;

export function parseReceiptText(text: string): ParsedReceipt {
  const low: string[] = [];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const up = ascii(text);

  // Genel toplam: ara toplam / KDV satırları hariç; fişte en alttaki toplam esas alınır
  let amount: number | undefined;
  const totalRe = new RegExp(
    String.raw`(GENEL TOPLAM|GRAND TOTAL|TOTAL DUE|AMOUNT DUE|TOPLAM TUTAR|ODENECEK|TOPLAM|TOTAL|TUTAR|AMOUNT)[^0-9\n]{0,20}` + NUM,
    "g",
  );
  for (const line of lines) {
    const u = ascii(line);
    if (/ARA ?TOPLAM|SUB ?TOTAL|KDV|VAT|TAX|VERGI|INDIRIM|DISCOUNT/.test(u)) continue;
    for (const m of u.matchAll(totalRe)) {
      const v = parseAmount(m[2]);
      if (v) amount = v;
    }
  }
  if (amount === undefined) {
    // Toplam etiketi yoksa en büyük tutar alınır (kontrol edilmeli)
    const all = Array.from(up.matchAll(new RegExp(NUM + String.raw`\s?(?:TL|TRY|EUR|USD|€|\$|₺)`, "g")))
      .map((m) => parseAmount(m[1]))
      .filter((v): v is number => !!v);
    if (all.length) {
      amount = Math.max(...all);
      low.push("amount");
    }
  }

  const currency = CURRENCY.find(([re]) => re.test(up))?.[1];
  if (!currency) low.push("currency");

  const dates = findDates(text);
  const date = dates[0]?.iso;
  if (!date) low.push("date");

  const category = CATEGORY.find(([re]) => re.test(up))?.[1];
  if (!category) low.push("category");

  const vendor = lines.find((l) => /[A-Za-zÇĞİÖŞÜçğıöşü]{3}/.test(l))?.slice(0, 60);
  return { source: "text", category, date, amount, currency, vendor, low };
}
