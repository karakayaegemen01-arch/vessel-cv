// Bordro PDF'leri: kişi bordrosu (payslip), gemi aylık bordrosu, allotment ödeme listesi.
import type { CrewMember, Payslip, Rank, Vessel } from "@/domain/types";
import { asciiName, BRAND, d, download, footers, header, keyValues, M, money, newDoc, pageW, section, setText, signatures, table } from "@/lib/pdf/kit";
import { lineSums } from "@/domain/rules/payroll";
import { periodLabel } from "./service";

/** Bordro kalemlerinin iki dilli adları (PDF) */
export const LINE_LABELS: Record<string, string> = {
  base: "Taban ücret / Basic wage",
  overtime: "Garanti fazla mesai / Guaranteed overtime",
  leavePay: "İzin ücreti / Leave pay",
  leaveSubsistence: "İzin istihkakı / Leave subsistence",
  bonus: "Şirket ikramiyesi / Company bonus",
  travel_expense: "Yol masrafı / Travel expense",
  overtime_extra: "Ek mesai / Extra overtime",
  other: "Diğer ek ödeme / Other addition",
  advance: "Gemide nakit avans / Cash advance",
  slopchest: "Slopchest / Slop chest",
  deduction: "Kesinti / Deduction",
};

function lineLabel(code: string, label?: string, kind?: string) {
  const key = code === "overtime" && kind === "addition" ? "overtime_extra" : code;
  const base = LINE_LABELS[key] ?? code;
  return label && kind !== "earning" && !base.startsWith(label) ? `${base}: ${label}` : base;
}

export interface SlipCtx {
  crew?: CrewMember;
  rank?: Rank;
  vessel?: Vessel;
}

function name(c?: CrewMember) {
  return c ? `${c.firstName} ${c.lastName}` : "";
}

function drawSlip(doc: Awaited<ReturnType<typeof newDoc>>, slip: Payslip, ctx: SlipCtx) {
  let y = header(doc, "BORDRO / PAYSLIP", periodLabel(slip.period, "tr").toLocaleUpperCase("tr-TR"));
  y = keyValues(doc, y + 2, [
    ["Personel / Seafarer", name(ctx.crew)],
    ["Sicil No / Crew No", ctx.crew?.crewNo ?? ""],
    ["Rütbe / Rank", ctx.rank ? `${ctx.rank.code} – ${ctx.rank.name.tr}` : ""],
    ["Gemi / Vessel", ctx.vessel?.name ?? ""],
    ["Dönem / Period", `${d(slip.signOn)} – ${d(slip.signOff)}`],
    ["Gün / Days", `${slip.days} / 30`],
    ["Aylık ücret / Monthly wage", money(slip.monthlyWage, slip.currency)],
    ["Kontrat / Contract", slip.contractId ? "Var / Yes" : "Rütbe ücreti / Rank scale"],
  ]);

  y = section(doc, y + 2, "Kazançlar ve kesintiler / Earnings and deductions");
  const rows = slip.lines.map((l) => [
    lineLabel(l.code, l.label, l.kind),
    l.kind === "deduction" ? "" : money(l.amount, l.currency),
    l.kind === "deduction" ? money(l.amount, l.currency) : "",
  ]);
  rows.push(["TOPLAM / TOTAL", money(slip.gross, slip.currency), money(slip.deductions, slip.currency)]);
  y = table(
    doc,
    y,
    [
      { title: "Kalem / Item", width: 60 },
      { title: "Kazanç / Earning", width: 20, align: "right" },
      { title: "Kesinti / Deduction", width: 20, align: "right" },
    ],
    rows,
    { boldLastRow: true },
  );

  // Net tutar şeridi
  const w = pageW(doc) - 2 * M;
  doc.setFillColor(...BRAND.ink);
  doc.rect(M, y, w, 11, "F");
  doc.setFillColor(...BRAND.orange);
  doc.rect(M, y + 10.2, w, 0.8, "F");
  setText(doc, 9, true, [255, 255, 255]);
  doc.text("NET ÖDENECEK / NET PAYABLE", M + 4, y + 7);
  setText(doc, 13, true, [255, 255, 255]);
  doc.text(money(slip.net, slip.currency), M + w - 4, y + 7.4, { align: "right" });
  y += 17;
  if (slip.otherCurrency.length) {
    setText(doc, 8, false, BRAND.muted);
    doc.text(`Ayrıca ödenecek (farklı para birimi) / Paid separately: ${slip.otherCurrency.map((o) => money(o.amount, o.currency)).join(", ")}`, M, y);
    y += 6;
  }

  y = section(doc, y + 2, "Ödeme dağılımı / Payment distribution");
  const pay: string[][] = [];
  if (slip.allotment)
    pay.push([
      `Allotment (%${slip.allotment.percent}): ${slip.allotment.recipientName}`,
      `${slip.allotment.bankName}\n${slip.allotment.iban}`,
      money(slip.allotment.amount, slip.currency),
      statusText(slip.allotment.status, slip.allotment.paidAt),
    ]);
  pay.push([
    "Personel hesabı / Seafarer's account",
    `${slip.toCrew.bankName ?? "–"}\n${slip.toCrew.iban ?? ""}`,
    money(slip.toCrew.amount, slip.currency),
    statusText(slip.toCrew.status, slip.toCrew.paidAt),
  ]);
  y = table(
    doc,
    y,
    [
      { title: "Alıcı / Payee", width: 34 },
      { title: "Banka / Bank", width: 34 },
      { title: "Tutar / Amount", width: 16, align: "right" },
      { title: "Durum / Status", width: 16 },
    ],
    pay,
  );
  y = signatures(doc, y + 6, ["Ofis / Office", "Personel / Seafarer"]);
  return y;
}

function statusText(s: string, at?: string) {
  if (s === "paid") return `Ödendi / Paid${at ? "\n" + d(at) : ""}`;
  if (s === "failed") return "Başarısız / Failed";
  return "Planlandı / Scheduled";
}

export async function downloadPayslipPdf(slip: Payslip, ctx: SlipCtx) {
  const doc = await newDoc("portrait", `Bordro ${slip.period} ${name(ctx.crew)}`);
  drawSlip(doc, slip, ctx);
  footers(doc, "Bordro / Payslip");
  download(doc, `Bordro-${slip.period}-${asciiName(name(ctx.crew))}.pdf`);
}

export interface PeriodRow {
  slip: Pick<
    Payslip,
    "crewId" | "vesselId" | "rankId" | "days" | "monthlyWage" | "gross" | "deductions" | "net" | "allotment" | "toCrew" | "currency" | "lines"
  > & {
    crewConfirm?: Payslip["crewConfirm"];
  };
  crew?: CrewMember;
  rank?: Rank;
  vessel?: Vessel;
  published: boolean;
}

/** Aylık bordro listesi (yatay A4) */
export async function downloadPeriodPdf(period: string, rows: PeriodRow[], vesselName?: string) {
  const doc = await newDoc("landscape", `Bordro ${period}`);
  let y = header(doc, "AYLIK BORDRO / MONTHLY PAYROLL", `${periodLabel(period, "tr").toLocaleUpperCase("tr-TR")}${vesselName ? "  •  " + vesselName : ""}`);
  const byCur = new Map<string, { adv: number; slop: number; travel: number; net: number; al: number; crew: number }>();
  const body = rows.map((r, i) => {
    const s = lineSums(r.slip);
    const cur = r.slip.currency;
    const t = byCur.get(cur) ?? { adv: 0, slop: 0, travel: 0, net: 0, al: 0, crew: 0 };
    const travelMain = s.travel.find((x) => x.currency === cur)?.amount ?? 0;
    t.adv += s.advance;
    t.slop += s.slopchest;
    t.travel += travelMain;
    t.net += r.slip.net;
    t.al += r.slip.allotment?.amount ?? 0;
    t.crew += r.slip.toCrew.amount;
    byCur.set(cur, t);
    const c = "crewConfirm" in r.slip ? r.slip.crewConfirm : undefined;
    return [
      String(i + 1),
      name(r.crew),
      r.rank?.code ?? "",
      r.vessel?.name ?? "",
      String(r.slip.days),
      money(r.slip.monthlyWage, cur),
      s.advance ? money(s.advance, cur) : "–",
      s.slopchest ? money(s.slopchest, cur) : "–",
      s.travel.length ? s.travel.map((x) => money(x.amount, x.currency)).join(" + ") : "–",
      money(r.slip.net, cur),
      r.slip.allotment ? money(r.slip.allotment.amount, cur) : "–",
      money(r.slip.toCrew.amount, cur),
      !r.published ? "Taslak" : c ? (c.by === "crew" ? "Personel teyit" : "Ofis teyit") + " " + d(c.at.slice(0, 10)) : "Teyit bekliyor",
    ];
  });
  for (const [cur, t] of byCur)
    body.push([
      "",
      `TOPLAM (${cur})`,
      "",
      "",
      "",
      "",
      money(t.adv, cur),
      money(t.slop, cur),
      money(t.travel, cur),
      money(t.net, cur),
      money(t.al, cur),
      money(t.crew, cur),
      "",
    ]);
  y = table(
    doc,
    y + 2,
    [
      { title: "#", width: 3 },
      { title: "Personel", width: 15 },
      { title: "Rütbe", width: 5 },
      { title: "Gemi", width: 10 },
      { title: "Gün", width: 4, align: "right" },
      { title: "Aylık ücret", width: 9, align: "right" },
      { title: "Avans", width: 8, align: "right" },
      { title: "Slopchest", width: 8, align: "right" },
      { title: "Yol masrafı", width: 9, align: "right" },
      { title: "Net", width: 9, align: "right" },
      { title: "Allotment", width: 9, align: "right" },
      { title: "Personele", width: 9, align: "right" },
      { title: "Teyit", width: 11 },
    ],
    body,
    { fontSize: 7.5, zebra: true, boldLastRow: byCur.size === 1 },
  );
  signatures(doc, y + 6, ["Hazırlayan / Prepared by", "Onaylayan / Approved by"]);
  footers(doc, "Aylık bordro");
  download(doc, `Bordro-${period}${vesselName ? "-" + asciiName(vesselName) : ""}.pdf`);
}

/** Banka talimatı için allotment listesi */
export async function downloadAllotmentPdf(period: string, rows: PeriodRow[], vesselName?: string) {
  const doc = await newDoc("landscape", `Allotment ${period}`);
  let y = header(doc, "ALLOTMENT ÖDEME LİSTESİ", `${periodLabel(period, "tr").toLocaleUpperCase("tr-TR")}${vesselName ? "  •  " + vesselName : ""}`);
  const list = rows.filter((r) => r.slip.allotment);
  const totals = new Map<string, number>();
  const body = list.map((r, i) => {
    const a = r.slip.allotment!;
    totals.set(r.slip.currency, (totals.get(r.slip.currency) ?? 0) + a.amount);
    return [
      String(i + 1),
      a.recipientName,
      a.bankName,
      a.iban,
      `${name(r.crew)} (${r.rank?.code ?? ""})`,
      `%${a.percent}`,
      money(a.amount, r.slip.currency),
      statusText(a.status, a.paidAt).replace("\n", " "),
    ];
  });
  for (const [cur, t] of totals) body.push(["", `TOPLAM (${cur})`, "", "", "", "", money(t, cur), ""]);
  y = table(
    doc,
    y + 2,
    [
      { title: "#", width: 3 },
      { title: "Alıcı", width: 16 },
      { title: "Banka", width: 12 },
      { title: "IBAN", width: 22 },
      { title: "Personel", width: 17 },
      { title: "Oran", width: 5, align: "right" },
      { title: "Tutar", width: 11, align: "right" },
      { title: "Durum", width: 12 },
    ],
    body,
    { fontSize: 7.5, zebra: true, boldLastRow: totals.size === 1 },
  );
  signatures(doc, y + 6, ["Hazırlayan / Prepared by", "Onaylayan / Approved by"]);
  footers(doc, "Allotment");
  download(doc, `Allotment-${period}${vesselName ? "-" + asciiName(vesselName) : ""}.pdf`);
}
