// Ortak PDF araçları (jsPDF, saf JS: WebContainers uyumlu).
// Marka başlığı (logo + turuncu çizgi), tablo (sayfa taşmasında başlık tekrarlanır), alt bilgi ve indirme.
// Not: gömülü Noto Sans alt kümesinde "·", "→", "✓", "★" yok. Ayraç olarak "•" veya "–" kullanın.
import type { jsPDF as JsPDF } from "jspdf";
import { COMPANY } from "@/core/config";

export type Doc = JsPDF;

export const BRAND = {
  ink: [64, 64, 65] as [number, number, number],
  orange: [233, 97, 51] as [number, number, number],
  muted: [120, 120, 122] as [number, number, number],
  line: [210, 208, 205] as [number, number, number],
  band: [244, 242, 239] as [number, number, number],
};

let fontCache: { regular: string; bold: string } | null = null;
let logoCache: string | null = null;

async function toBase64(url: string) {
  const buf = await (await fetch(url)).arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export async function setupFonts(doc: JsPDF) {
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

/** Yeni A4 belge (yazı tipi ve logo hazır) */
export async function newDoc(orientation: "portrait" | "landscape" = "portrait", title = "") {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation });
  await setupFonts(doc);
  if (!logoCache) {
    try {
      logoCache = "data:image/png;base64," + (await toBase64("/brand/logo.png"));
    } catch {
      logoCache = "";
    }
  }
  doc.setProperties({ title, author: COMPANY.name, creator: "vesselcv.com" });
  return doc;
}

export const M = 14; // kenar boşluğu (mm)

export function pageW(doc: JsPDF) {
  return doc.internal.pageSize.getWidth();
}
export function pageH(doc: JsPDF) {
  return doc.internal.pageSize.getHeight();
}

export function setText(doc: JsPDF, size: number, bold = false, color: [number, number, number] = BRAND.ink) {
  doc.setFont("Noto", bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(...color);
}

/** Marka başlığı: logo solda, başlık/alt başlık sağda, altında turuncu çizgi. Dönen değer: içerik başlangıç y. */
export function header(doc: JsPDF, title: string, subtitle?: string) {
  const w = pageW(doc);
  if (logoCache) doc.addImage(logoCache, "PNG", M, 10, 40, 6);
  setText(doc, 7, false, BRAND.muted);
  doc.text(COMPANY.name, M, 21);
  setText(doc, 14, true);
  doc.text(title, w - M, 14, { align: "right" });
  if (subtitle) {
    setText(doc, 8.5, false, BRAND.muted);
    doc.text(subtitle, w - M, 19.5, { align: "right" });
  }
  doc.setFillColor(...BRAND.orange);
  doc.rect(M, 24, w - 2 * M, 0.8, "F");
  return 31;
}

/** Tüm sayfalara alt bilgi ve sayfa numarası */
export function footers(doc: JsPDF, note?: string) {
  const n = doc.getNumberOfPages();
  const w = pageW(doc);
  const h = pageH(doc);
  const stamp = new Date().toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BRAND.line);
    doc.setLineWidth(0.2);
    doc.line(M, h - 11, w - M, h - 11);
    setText(doc, 7, false, BRAND.muted);
    doc.text(`${note ? note + "  •  " : ""}vesselcv.com  •  ${stamp}`, M, h - 7);
    doc.text(`${i} / ${n}`, w - M, h - 7, { align: "right" });
  }
}

/** Sayfa sonuna yaklaşıldıysa yeni sayfa açar */
export function ensureSpace(doc: JsPDF, y: number, need: number, onNewPage?: () => number) {
  if (y + need <= pageH(doc) - 16) return y;
  doc.addPage();
  return onNewPage ? onNewPage() : 18;
}

/** Bölüm başlığı (koyu yazı, ince alt çizgi) */
export function section(doc: JsPDF, y: number, title: string) {
  // Başlık sayfa dibinde yalnız kalmasın
  y = ensureSpace(doc, y, 28);
  setText(doc, 10.5, true);
  doc.text(title, M, y);
  doc.setDrawColor(...BRAND.ink);
  doc.setLineWidth(0.3);
  doc.line(M, y + 1.6, pageW(doc) - M, y + 1.6);
  return y + 6;
}

/** Etiket: değer satırları, iki sütun */
export function keyValues(doc: JsPDF, y: number, rows: [string, string][], cols = 2) {
  const w = pageW(doc) - 2 * M;
  const colW = w / cols;
  const lineH = 5.2;
  for (let i = 0; i < rows.length; i += cols) {
    // Uzun değerler en fazla iki satıra kayar
    setText(doc, 8.5, true);
    const wrapped = rows.slice(i, i + cols).map(([, v]) => (doc.splitTextToSize(v || "–", colW * 0.58) as string[]).slice(0, 2));
    const h = Math.max(...wrapped.map((l) => l.length)) * 4 + 1.2;
    y = ensureSpace(doc, y, h);
    for (let c = 0; c < cols && i + c < rows.length; c++) {
      const [k] = rows[i + c];
      const x = M + c * colW;
      setText(doc, 7.5, false, BRAND.muted);
      doc.text(k, x, y);
      setText(doc, 8.5, true);
      doc.text(wrapped[c], x + colW * 0.4, y);
    }
    y += Math.max(lineH, h);
  }
  return y + 1;
}

export interface Col {
  title: string;
  width: number; // oran (toplam = tablo genişliği)
  align?: "left" | "right" | "center";
}

/** Basit tablo: başlık şeridi, ince satır çizgileri, uzun metin satır kaydırır, sayfa taşarsa başlık tekrarlanır */
export function table(doc: JsPDF, y: number, cols: Col[], rows: string[][], opts: { fontSize?: number; boldLastRow?: boolean; zebra?: boolean } = {}) {
  const fs = opts.fontSize ?? 8;
  const total = cols.reduce((s, c) => s + c.width, 0);
  const tw = pageW(doc) - 2 * M;
  const ws = cols.map((c) => (c.width / total) * tw);
  const pad = 1.6;
  const lh = fs * 0.42;

  const drawHead = (yy: number) => {
    doc.setFillColor(...BRAND.ink);
    doc.rect(M, yy, tw, 6.4, "F");
    setText(doc, fs - 0.5, true, [255, 255, 255]);
    let x = M;
    cols.forEach((c, i) => {
      const tx = c.align === "right" ? x + ws[i] - pad : c.align === "center" ? x + ws[i] / 2 : x + pad;
      doc.text(c.title, tx, yy + 4.3, { align: c.align ?? "left" });
      x += ws[i];
    });
    return yy + 6.4;
  };

  y = ensureSpace(doc, y, 14);
  y = drawHead(y);
  rows.forEach((row, ri) => {
    const last = opts.boldLastRow && ri === rows.length - 1;
    setText(doc, fs, last);
    const wrapped = row.map((cell, i) => doc.splitTextToSize(cell ?? "", ws[i] - 2 * pad) as string[]);
    const h = Math.max(...wrapped.map((l) => l.length)) * lh + 2.6;
    if (y + h > pageH(doc) - 16) {
      doc.addPage();
      y = drawHead(18);
      setText(doc, fs, last);
    }
    if (last) {
      doc.setFillColor(...BRAND.band);
      doc.rect(M, y, tw, h, "F");
    } else if (opts.zebra && ri % 2 === 1) {
      doc.setFillColor(250, 249, 247);
      doc.rect(M, y, tw, h, "F");
    }
    let x = M;
    wrapped.forEach((lines, i) => {
      const c = cols[i];
      const tx = c.align === "right" ? x + ws[i] - pad : c.align === "center" ? x + ws[i] / 2 : x + pad;
      doc.text(lines, tx, y + 1.3 + lh * 0.85, { align: c.align ?? "left" });
      x += ws[i];
    });
    doc.setDrawColor(...BRAND.line);
    doc.setLineWidth(0.15);
    doc.line(M, y + h, M + tw, y + h);
    y += h;
  });
  return y + 3;
}

/** İmza kutuları */
export function signatures(doc: JsPDF, y: number, labels: string[]) {
  y = ensureSpace(doc, y, 26);
  const w = (pageW(doc) - 2 * M) / labels.length;
  labels.forEach((l, i) => {
    const x = M + i * w;
    doc.setDrawColor(...BRAND.ink);
    doc.setLineWidth(0.2);
    doc.line(x + 4, y + 16, x + w - 4, y + 16);
    setText(doc, 7.5, false, BRAND.muted);
    doc.text(l, x + w / 2, y + 20, { align: "center" });
  });
  return y + 26;
}

/** tr-TR tarih (GG.AA.YYYY) */
export function d(iso?: string | null) {
  if (!iso) return "–";
  return new Date(iso.slice(0, 10) + "T00:00:00").toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function money(n: number, currency: string) {
  return `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ${currency}`;
}

/** Dosya adı için Türkçe karaktersiz metin */
export function asciiName(x: string) {
  return x
    .replace(/ı/g, "i")
    .replace(/İ/g, "I")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** PDF'i indirir */
export function download(doc: JsPDF, fileName: string) {
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
