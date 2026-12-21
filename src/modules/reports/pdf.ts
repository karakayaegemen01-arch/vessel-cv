// Tek tıkla PDF raporları: Crew List, Sea Service, Personel Dosyası, Belge bitiş listesi, Crew change programı.
import type { Appraisal, Assignment, Contract, CrewDocument, CrewMember, DocumentTypeCode, Rank, SeaServiceRecord, Vessel } from "@/domain/types";
import { upcomingCrewChanges } from "@/domain/rules/crewChange";
import { asciiName, d, download, footers, header, keyValues, M, money, newDoc, section, setText, table } from "@/lib/pdf/kit";
import { daysUntil, todayIso } from "@/lib/utils";

const DOC_TYPE: Record<DocumentTypeCode, string> = {
  passport: "Pasaport / Passport",
  seamans_book: "Gemiadamı cüzdanı / Seaman's book",
  stcw: "STCW",
  coc: "Yeterlik / CoC",
  medical: "Sağlık / Medical",
  residence: "İkamet / Residence",
};
const REL: Record<string, string> = { spouse: "Eşi / Spouse", mother: "Annesi / Mother", father: "Babası / Father", sibling: "Kardeşi / Sibling" };
const STATUS: Record<string, string> = { approved: "Geçerli", expired: "Süresi doldu", pending_review: "Onay bekliyor", rejected: "Reddedildi" };

const full = (c?: CrewMember) => (c ? `${c.firstName} ${c.lastName}` : "");
const docOf = (docs: CrewDocument[], crewId: string, type: DocumentTypeCode) =>
  docs.filter((x) => x.crewId === crewId && x.type === type).sort((a, b) => (b.expiresAt ?? "").localeCompare(a.expiresAt ?? ""))[0];

function days(a: string, b: string) {
  return Math.max(0, Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000) + 1);
}
function ym(n: number) {
  const m = Math.floor(n / 30.4375);
  const r = Math.round(n - m * 30.4375);
  return `${m} ay ${r} gün`;
}

/* ---------------- Crew List (IMO FAL Form 5 düzeninde) ---------------- */
export async function crewListPdf(vessel: Vessel, onboard: Assignment[], crew: CrewMember[], ranks: Rank[], docs: CrewDocument[]) {
  const doc = await newDoc("landscape", `Crew List ${vessel.name}`);
  let y = header(doc, "CREW LIST", `${vessel.name}  •  IMO ${vessel.imoNo}`);
  y = keyValues(
    doc,
    y + 1,
    [
      ["Gemi / Vessel", vessel.name],
      ["IMO No", vessel.imoNo],
      ["Bayrak / Flag", vessel.flag],
      ["Çağrı işareti / Call sign", vessel.callSign ?? ""],
      ["Tarih / Date", d(todayIso())],
      ["Kişi sayısı / Number of crew", String(onboard.length)],
    ],
    3,
  );
  const rows = onboard
    .map((a) => ({ a, c: crew.find((x) => x.id === a.crewId), r: ranks.find((x) => x.id === a.rankId) }))
    .sort((x, y2) => (x.r?.sortOrder ?? 0) - (y2.r?.sortOrder ?? 0))
    .map(({ a, c, r }, i) => {
      const pp = c && docOf(docs, c.id, "passport");
      const sb = c && docOf(docs, c.id, "seamans_book");
      return [
        String(i + 1),
        `${(c?.lastName ?? "").toLocaleUpperCase("tr-TR")}, ${c?.firstName ?? ""}`,
        r ? `${r.code}\n${r.name.en}` : "",
        c?.nationality ?? "",
        `${d(c?.birthDate)}\n${c?.identity?.birthPlace ?? ""}`,
        pp ? `${pp.documentNo}\n${d(pp.expiresAt)}` : "–",
        sb ? `${sb.documentNo}\n${d(sb.expiresAt)}` : "–",
        `${d(a.signOnDate)}\n${a.signOnPort ?? ""}`,
      ];
    });
  y = table(
    doc,
    y + 1,
    [
      { title: "No", width: 3 },
      { title: "Soyadı, Adı / Name", width: 17 },
      { title: "Rütbe / Rank", width: 12 },
      { title: "Uyruk / Nationality", width: 9 },
      { title: "Doğum / Birth date, place", width: 12 },
      { title: "Pasaport / Passport, exp.", width: 12 },
      { title: "Cüzdan / Seaman's book, exp.", width: 13 },
      { title: "Katılış / Sign-on", width: 12 },
    ],
    rows,
    { fontSize: 7.5, zebra: true },
  );
  setText(doc, 8);
  doc.text("Kaptan / Master: ........................................   İmza / Signature: ....................   Mühür / Stamp", M, y + 10);
  footers(doc, `Crew List – ${vessel.name}`);
  download(doc, `Crew-List-${asciiName(vessel.name)}-${todayIso()}.pdf`);
}

/* ---------------- Sea Service ---------------- */
interface ServiceRow {
  company: string;
  vessel: string;
  type: string;
  rankId: string;
  from: string;
  to: string;
  ongoing?: boolean;
}

function serviceRows(c: CrewMember, assignments: Assignment[], records: SeaServiceRecord[], vessels: Vessel[]): ServiceRow[] {
  const ours: ServiceRow[] = assignments
    .filter((a) => a.crewId === c.id && a.signOnDate && (a.status === "completed" || a.status === "onboard"))
    .map((a) => {
      const v = vessels.find((x) => x.id === a.vesselId);
      return {
        company: "Battal Marine",
        vessel: v?.name ?? "",
        type: v?.type.replace(/_/g, " ") ?? "",
        rankId: a.rankId,
        from: a.signOnDate!,
        to: a.actualSignOffDate ?? todayIso(),
        ongoing: a.status === "onboard",
      };
    });
  const prev: ServiceRow[] = records
    .filter((r) => r.crewId === c.id)
    .map((r) => ({ company: r.company, vessel: r.vesselName, type: r.vesselType, rankId: r.rankId, from: r.signOn, to: r.signOff }));
  return [...ours, ...prev].sort((a, b) => b.from.localeCompare(a.from));
}

function drawService(doc: Awaited<ReturnType<typeof newDoc>>, y: number, rows: ServiceRow[], ranks: Rank[]) {
  const rk = (id: string) => ranks.find((r) => r.id === id)?.code ?? "";
  y = table(
    doc,
    y,
    [
      { title: "Şirket / Company", width: 16 },
      { title: "Gemi / Vessel", width: 16 },
      { title: "Tip / Type", width: 13 },
      { title: "Rütbe / Rank", width: 8 },
      { title: "Katılış / From", width: 11 },
      { title: "Ayrılış / To", width: 11 },
      { title: "Süre / Duration", width: 12, align: "right" },
    ],
    rows.map((r) => [r.company, r.vessel, r.type, rk(r.rankId), d(r.from), r.ongoing ? "Devam / Ongoing" : d(r.to), ym(days(r.from, r.to))]),
    { fontSize: 7.5, zebra: true },
  );
  const byRank = new Map<string, number>();
  rows.forEach((r) => byRank.set(r.rankId, (byRank.get(r.rankId) ?? 0) + days(r.from, r.to)));
  const total = [...byRank.values()].reduce((a, b) => a + b, 0);
  const ourDays = rows.filter((r) => r.company === "Battal Marine").reduce((s, r) => s + days(r.from, r.to), 0);
  y = table(
    doc,
    y + 2,
    [
      { title: "Rütbe / Rank", width: 50 },
      { title: "Toplam / Total", width: 50, align: "right" },
    ],
    [
      ...[...byRank.entries()].map(([k, v]) => [rk(k), ym(v)]),
      ["Şirketimizde / With us", ym(ourDays)],
      ["TOPLAM DENİZ HİZMETİ / TOTAL SEA SERVICE", ym(total)],
    ],
    { boldLastRow: true },
  );
  return y;
}

export async function seaServicePdf(c: CrewMember, ranks: Rank[], assignments: Assignment[], records: SeaServiceRecord[], vessels: Vessel[]) {
  const doc = await newDoc("portrait", `Sea Service ${full(c)}`);
  const rank = ranks.find((r) => r.id === c.rankId);
  let y = header(doc, "DENİZ HİZMET BELGESİ", "SEA SERVICE RECORD");
  y = keyValues(doc, y + 2, [
    ["Personel / Seafarer", full(c)],
    ["Sicil No / Crew No", c.crewNo],
    ["Rütbe / Rank", rank ? `${rank.code} – ${rank.name.en}` : ""],
    ["Doğum tarihi / Date of birth", d(c.birthDate)],
    ["Sicil limanı ve no / Registry", [c.identity?.registryPort, c.identity?.registryNo].filter(Boolean).join(" ")],
    ["Uyruk / Nationality", c.nationality],
  ]);
  y = section(doc, y + 2, "Hizmet kayıtları / Service records");
  drawService(doc, y, serviceRows(c, assignments, records, vessels), ranks);
  footers(doc, `Sea Service – ${full(c)}`);
  download(doc, `Sea-Service-${asciiName(full(c))}.pdf`);
}

/* ---------------- Personel Dosyası ---------------- */
export async function personnelFilePdf(
  c: CrewMember,
  ctx: {
    ranks: Rank[];
    assignments: Assignment[];
    records: SeaServiceRecord[];
    vessels: Vessel[];
    documents: CrewDocument[];
    contracts: Contract[];
    appraisals: Appraisal[];
  },
) {
  const doc = await newDoc("portrait", `Personel Dosyası ${full(c)}`);
  const rank = ctx.ranks.find((r) => r.id === c.rankId);
  let y = header(doc, "PERSONEL DOSYASI", "SEAFARER FILE");
  y = section(doc, y + 2, "Kişisel bilgiler / Personal details");
  y = keyValues(doc, y, [
    ["Ad Soyad / Name", full(c)],
    ["Sicil No / Crew No", c.crewNo],
    ["Rütbe / Rank", rank ? `${rank.code} – ${rank.name.tr}` : ""],
    ["Uyruk / Nationality", c.nationality],
    ["Doğum / Birth", `${d(c.birthDate)} ${c.identity?.birthPlace ?? ""}`],
    ["Baba adı / Father's name", c.identity?.fatherName ?? ""],
    ["T.C. Kimlik No / National ID", c.identity?.nationalId ?? ""],
    ["SGK No", c.identity?.sgkNo ?? ""],
    ["Telefon / Phone", c.phone],
    ["E-posta / E-mail", c.email ?? ""],
    ["Adres / Address", c.address ? `${c.address.line}, ${c.address.district}/${c.address.city}` : c.city],
    ["İşe giriş / Joined", d(c.companyJoinDate)],
    ["Yakını / Next of kin", `${c.nextOfKin.name} (${REL[c.nextOfKin.relation] ?? ""})`],
    ["Yakın telefonu / NoK phone", c.nextOfKin.phone],
    ["Banka / Bank", c.bank ? `${c.bank.bankName} ${c.bank.iban}` : ""],
    ["Allotment", c.allotment ? `%${c.allotment.percent} ${c.allotment.recipientName}` : "–"],
  ]);

  y = section(doc, y + 2, "Belgeler / Documents");
  y = table(
    doc,
    y,
    [
      { title: "Tür / Type", width: 16 },
      { title: "Belge / Document", width: 34 },
      { title: "No", width: 14 },
      { title: "Veriliş / Issued", width: 12 },
      { title: "Bitiş / Expiry", width: 12 },
      { title: "Durum / Status", width: 12 },
    ],
    ctx.documents
      .filter((x) => x.crewId === c.id)
      .sort((a, b) => a.type.localeCompare(b.type))
      .map((x) => [DOC_TYPE[x.type], x.title, x.documentNo, d(x.issuedAt), x.expiresAt ? d(x.expiresAt) : "Süresiz", STATUS[x.status] ?? x.status]),
    { fontSize: 7.5, zebra: true },
  );

  y = section(doc, y + 2, "Deniz hizmeti / Sea service");
  y = drawService(doc, y, serviceRows(c, ctx.assignments, ctx.records, ctx.vessels), ctx.ranks);

  const ks = ctx.contracts.filter((k) => k.crewId === c.id).sort((a, b) => b.startDate.localeCompare(a.startDate));
  if (ks.length) {
    y = section(doc, y + 2, "Kontratlar / Contracts");
    y = table(
      doc,
      y,
      [
        { title: "Gemi / Vessel", width: 22 },
        { title: "Rütbe / Rank", width: 12 },
        { title: "Başlangıç / Start", width: 14 },
        { title: "Bitiş / End", width: 14 },
        { title: "Süre / Months", width: 10, align: "right" },
        { title: "Aylık ücret / Wage", width: 16, align: "right" },
        { title: "Durum / Status", width: 12 },
      ],
      ks.map((k) => [
        ctx.vessels.find((v) => v.id === k.vesselId)?.name ?? "",
        ctx.ranks.find((r) => r.id === k.rankId)?.code ?? "",
        d(k.startDate),
        d(k.endDate),
        String(k.durationMonths),
        money(k.basicWage, k.currency),
        k.status === "active" ? "Aktif" : k.status === "draft" ? "Hazırlanıyor" : "Bitti",
      ]),
      { fontSize: 7.5 },
    );
  }

  const aps = ctx.appraisals.filter((a) => a.crewId === c.id);
  if (aps.length) {
    y = section(doc, y + 2, "Performans / Appraisals");
    const REC: Record<string, string> = { promote: "Terfi önerilir", re_employ: "Tekrar çalışır", not_recommended: "Önerilmez" };
    y = table(
      doc,
      y,
      [
        { title: "Gemi / Vessel", width: 20 },
        { title: "Dönem / Period", width: 24 },
        { title: "Değerlendiren / Evaluator", width: 22 },
        { title: "Ortalama / Avg.", width: 10, align: "right" },
        { title: "Öneri / Recommendation", width: 18 },
      ],
      aps.map((a) => [
        ctx.vessels.find((v) => v.id === a.vesselId)?.name ?? "",
        `${d(a.periodFrom)} – ${d(a.periodTo)}`,
        a.evaluatorName,
        a.overall.toFixed(1),
        REC[a.recommendation],
      ]),
      { fontSize: 7.5 },
    );
  }
  void y;
  footers(doc, `Personel dosyası – ${full(c)} – Gizli / Confidential`);
  download(doc, `Personel-Dosyasi-${asciiName(full(c))}.pdf`);
}

/* ---------------- Belge bitiş listesi ---------------- */
export async function expiringDocsPdf(
  withinDays: number,
  ctx: { documents: CrewDocument[]; crew: CrewMember[]; ranks: Rank[]; vessels: Vessel[]; assignments: Assignment[]; vesselId?: string },
) {
  const doc = await newDoc("landscape", "Belge bitiş listesi");
  const vName = ctx.vesselId ? ctx.vessels.find((v) => v.id === ctx.vesselId)?.name : undefined;
  let y = header(doc, "BELGE BİTİŞ LİSTESİ", `${withinDays} gün içinde ve süresi dolmuş${vName ? "  •  " + vName : ""}`);
  const active = ctx.assignments.filter((a) => (a.status === "onboard" || a.status === "planned") && (!ctx.vesselId || a.vesselId === ctx.vesselId));
  const byCrew = new Map(active.map((a) => [a.crewId, a]));
  const rows = ctx.documents
    .filter((x) => byCrew.has(x.crewId) && x.expiresAt && daysUntil(x.expiresAt) <= withinDays && x.status !== "rejected")
    .sort((a, b) => (a.expiresAt ?? "").localeCompare(b.expiresAt ?? ""))
    .map((x) => {
      const a = byCrew.get(x.crewId)!;
      const c = ctx.crew.find((k) => k.id === x.crewId);
      const left = daysUntil(x.expiresAt!);
      return [
        full(c),
        ctx.ranks.find((r) => r.id === a.rankId)?.code ?? "",
        `${ctx.vessels.find((v) => v.id === a.vesselId)?.name ?? ""}\n${a.status === "onboard" ? "Gemide" : "Katılacak"}`,
        DOC_TYPE[x.type],
        x.title,
        d(x.expiresAt),
        left < 0 ? `${-left} gün önce doldu` : `${left} gün`,
      ];
    });
  y = table(
    doc,
    y + 2,
    [
      { title: "Personel", width: 16 },
      { title: "Rütbe", width: 6 },
      { title: "Gemi / Durum", width: 14 },
      { title: "Tür", width: 13 },
      { title: "Belge", width: 30 },
      { title: "Bitiş", width: 10 },
      { title: "Kalan", width: 11, align: "right" },
    ],
    rows.length ? rows : [["Listede belge yok", "", "", "", "", "", ""]],
    { fontSize: 7.5, zebra: true },
  );
  void y;
  footers(doc, "Belge bitiş listesi");
  download(doc, `Belge-Bitis-${withinDays}-gun-${todayIso()}.pdf`);
}

/* ---------------- Crew change programı ---------------- */
export async function crewChangePdf(
  withinDays: number,
  ctx: { assignments: Assignment[]; crew: CrewMember[]; ranks: Rank[]; vessels: Vessel[]; vesselId?: string },
) {
  const doc = await newDoc("landscape", "Crew change programı");
  const vName = ctx.vesselId ? ctx.vessels.find((v) => v.id === ctx.vesselId)?.name : undefined;
  let y = header(doc, "CREW CHANGE PROGRAMI", `Önümüzdeki ${withinDays} gün${vName ? "  •  " + vName : ""}`);
  const rows = upcomingCrewChanges(ctx.assignments, withinDays)
    .filter((r) => !ctx.vesselId || r.vesselId === ctx.vesselId)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => [
      d(r.date),
      ctx.vessels.find((v) => v.id === r.vesselId)?.name ?? "",
      r.port ?? "",
      ctx.ranks.find((k) => k.id === r.rankId)?.code ?? "",
      r.offCrewId ? full(ctx.crew.find((c) => c.id === r.offCrewId)) : "–",
      r.onCrewId ? full(ctx.crew.find((c) => c.id === r.onCrewId)) : "BELİRLENMEDİ",
    ]);
  y = table(
    doc,
    y + 2,
    [
      { title: "Tarih / Date", width: 12 },
      { title: "Gemi / Vessel", width: 16 },
      { title: "Liman / Port", width: 16 },
      { title: "Rütbe / Rank", width: 8 },
      { title: "Ayrılan / Off-signer", width: 20 },
      { title: "Katılan / On-signer", width: 20 },
    ],
    rows.length ? rows : [["Program boş", "", "", "", "", ""]],
    { fontSize: 8, zebra: true },
  );
  void y;
  footers(doc, "Crew change programı");
  download(doc, `Crew-Change-${todayIso()}.pdf`);
}
