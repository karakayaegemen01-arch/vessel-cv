// Kontrat PDF'i: personel, gemi ve kontrat bilgileriyle otomatik doldurulur.
// jsPDF saf JS'dir (WebContainers uyumlu). Türkçe karakterler için Noto Sans gömülür.
import type { jsPDF as JsPDF } from "jspdf";
import { COMPANY } from "@/core/config";
import type { Contract, CrewDocument, CrewMember, Rank, Vessel } from "@/domain/types";

export interface ContractPdfData {
  contract: Contract;
  crew: CrewMember;
  rank?: Rank;
  vessel?: Vessel;
  documents: CrewDocument[];
  /** Uzatma ise asıl kontrat */
  original?: Contract;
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

const d = (iso?: string | null) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
const money = (n: number, c: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);
const KIN: Record<string, string> = { spouse: "Eşi / Spouse", mother: "Annesi / Mother", father: "Babası / Father", sibling: "Kardeşi / Sibling" };

export function contractFileName(data: ContractPdfData) {
  const n = `${data.crew.firstName}-${data.crew.lastName}`.replace(/\s+/g, "-");
  return `${data.original ? "Kontrat-Uzatma" : "Kontrat"}-${n}-${data.contract.startDate}.pdf`;
}

export async function buildContractPdf(data: ContractPdfData): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  await setupFonts(doc);
  const { contract: k, crew: c, rank, vessel } = data;
  const W = 210;
  const M = 16;
  let y = 16;

  // Başlık
  doc.setFillColor(11, 58, 110);
  doc.rect(0, 0, W, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("Noto", "bold");
  doc.setFontSize(13);
  doc.text(COMPANY.name, M, 12);
  doc.setFont("Noto", "normal");
  doc.setFontSize(8.5);
  doc.text(`${COMPANY.address} – ${COMPANY.phone}`, M, 18);
  doc.setFontSize(8);
  doc.text(`Kontrat No / Contract No: ${k.id.toUpperCase()}`, W - M, 12, { align: "right" });
  doc.text(`Düzenlenme / Issued: ${d(new Date().toISOString().slice(0, 10))}`, W - M, 18, { align: "right" });

  y = 42;
  doc.setTextColor(17, 24, 39);
  doc.setFont("Noto", "bold");
  doc.setFontSize(14);
  doc.text(data.original ? "GEMİADAMI SÖZLEŞMESİ UZATMA EKİ" : "GEMİADAMI İŞ SÖZLEŞMESİ", W / 2, y, { align: "center" });
  doc.setFont("Noto", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(90, 90, 90);
  doc.text(data.original ? "Seafarer's Employment Agreement — Extension" : "Seafarer's Employment Agreement (MLC 2006)", W / 2, y + 6, { align: "center" });
  y += 14;

  const section = (title: string) => {
    doc.setFillColor(238, 242, 247);
    doc.rect(M, y, W - 2 * M, 7, "F");
    doc.setFont("Noto", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(11, 58, 110);
    doc.text(title, M + 2, y + 4.9);
    y += 10;
    doc.setTextColor(17, 24, 39);
  };

  const rows = (pairs: [string, string][]) => {
    const colW = (W - 2 * M) / 2;
    pairs.forEach(([label, value], i) => {
      const x = M + (i % 2) * colW;
      if (i % 2 === 0 && i > 0) y += 9.5;
      doc.setFont("Noto", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(110, 110, 110);
      doc.text(label, x + 2, y);
      // Uzun değerler kesilmesin: sığana kadar yazı boyutunu küçült
      let size = 10;
      doc.setFontSize(size);
      while (size > 6.5 && doc.getTextWidth(value || "—") > colW - 4) doc.setFontSize((size -= 0.5));
      doc.setTextColor(17, 24, 39);
      doc.text(value || "—", x + 2, y + 4.6);
    });
    y += 11.5;
  };

  const doc4 = (type: string) => data.documents.find((x) => x.type === type);
  const passport = doc4("passport");
  const book = doc4("seamans_book");
  const coc = data.documents.find((x) => x.type === "coc" && x.title.includes("CoC"));

  section("1. GEMİADAMI / SEAFARER");
  rows([
    ["Adı Soyadı / Full name", `${c.firstName} ${c.lastName}`],
    ["Personel No / Crew No", c.crewNo],
    ["Doğum tarihi / Date of birth", d(c.birthDate)],
    ["Uyruk / Nationality", c.nationality],
    ["Pasaport No / Passport", passport ? `${passport.documentNo} (${d(passport.expiresAt)})` : "—"],
    ["Gemiadamı Cüzdanı / Seaman's Book", book ? `${book.documentNo} (${d(book.expiresAt)})` : "—"],
    ["Telefon / Phone", c.phone],
    ["Yeterlik / CoC", coc ? coc.documentNo : "—"],
    ["Adres / Address", c.address ? `${c.address.line}, ${c.address.district} / ${c.address.city}` : c.city],
    ["Yakını / Next of kin", c.nextOfKin.name ? `${c.nextOfKin.name} – ${KIN[c.nextOfKin.relation] ?? ""} – ${c.nextOfKin.phone}` : "—"],
  ]);

  section("2. GEMİ VE GÖREV / VESSEL AND POSITION");
  rows([
    ["Gemi / Vessel", vessel?.name ?? "—"],
    ["IMO No", vessel?.imoNo ?? "—"],
    ["Bayrak / Flag", vessel?.flag ?? "—"],
    ["Rütbe / Rank", rank ? `${rank.code} – ${rank.name.tr} / ${rank.name.en}` : "—"],
  ]);

  section(data.original ? "3. UZATMA ŞARTLARI / EXTENSION TERMS" : "3. SÖZLEŞME ŞARTLARI / TERMS");
  const terms: [string, string][] = [
    ["Başlangıç / Start", d(k.startDate)],
    ["Bitiş / End", d(k.endDate)],
    ["Süre / Duration", `${k.durationMonths} ay / months (+/-1 ay / month)`],
    ["Aylık temel ücret / Basic monthly wage", money(k.basicWage, k.currency)],
  ];
  if (data.original) terms.unshift(["Asıl sözleşme / Original contract", data.original.id.toUpperCase()]);
  if (data.original) terms.splice(1, 0, ["Asıl sözleşme süresi / Original period", `${d(data.original.startDate)} – ${d(data.original.endDate)}`]);
  rows(terms);

  section("4. ÖDEME / PAYMENT");
  rows([
    ["Maaş hesabı / Salary account", c.bank ? `${c.bank.bankName} – ${c.bank.iban}` : "—"],
    ["Hesap sahibi / Account holder", c.bank?.accountHolder ?? "—"],
    ["Allotment", c.allotment ? `%${c.allotment.percent} – ${c.allotment.recipientName} (${KIN[c.allotment.relation] ?? ""})` : "Yok / None"],
    ["Allotment hesabı / account", c.allotment ? `${c.allotment.bankName} – ${c.allotment.iban}` : "—"],
  ]);

  // Genel hükümler
  doc.setFont("Noto", "normal");
  doc.setFontSize(8);
  doc.setTextColor(60, 60, 60);
  const clauses = [
    "Taraflar; çalışma ve dinlenme saatleri, yıllık izin, sağlık ve sosyal güvenlik, ülkeye dönüş (repatriation) ve şikayet prosedürü konularında MLC 2006 ve ilgili Türk mevzuatı hükümlerinin uygulanacağını kabul eder.",
    "The parties agree that hours of work and rest, paid leave, medical care and social security, repatriation and on-board complaint procedures are governed by MLC 2006 and applicable Turkish legislation.",
    "Bu sözleşme şirket ve gemiadamı tarafından imzalandığında geçerlilik kazanır. / This agreement becomes valid once signed by both the company and the seafarer.",
  ];
  clauses.forEach((cl) => {
    const lines = doc.splitTextToSize(cl, W - 2 * M);
    doc.text(lines, M, y);
    y += lines.length * 3.4 + 1.2;
  });

  // İmza alanları
  y = Math.max(y + 4, 240);
  if (y + 28 > 285) {
    // Sığmıyorsa imza alanları yeni sayfaya
    doc.addPage();
    y = 24;
  }
  const boxW = (W - 2 * M - 8) / 2;
  [
    ["ŞİRKET ADINA / FOR THE COMPANY", "Ad Soyad, İmza, Kaşe / Name, Signature, Stamp"],
    ["GEMİADAMI / SEAFARER", `${c.firstName} ${c.lastName} — İmza / Signature`],
  ].forEach(([title, hint], i) => {
    const x = M + i * (boxW + 8);
    doc.setDrawColor(180, 180, 180);
    doc.roundedRect(x, y, boxW, 28, 2, 2);
    doc.setFont("Noto", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(11, 58, 110);
    doc.text(title, x + 3, y + 5.5);
    doc.setFont("Noto", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(hint, x + 3, y + 25);
    doc.text("Tarih / Date: ____ / ____ / ________", x + 3, y + 20);
  });

  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text("Vessel CV – Bu belge sistem tarafından personel kayıtlarından otomatik oluşturulmuştur.", W / 2, 290, { align: "center" });

  return doc.output("blob");
}

/** PDF'i yeni sekmede açar (tarayıcıdan indirilebilir/yazdırılabilir) */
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
