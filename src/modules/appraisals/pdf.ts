// Performans değerlendirme formu PDF'i
import type { Appraisal, CrewMember, Rank, Vessel } from "@/domain/types";
import { asciiName, BRAND, d, download, footers, header, keyValues, M, newDoc, pageW, section, setText, signatures, table } from "@/lib/pdf/kit";
import { CRITERIA } from "./criteria";

const CRIT: Record<string, string> = {
  knowledge: "Mesleki bilgi / Professional knowledge",
  performance: "İş kalitesi / Job performance",
  safety: "Emniyet ve çevre bilinci / Safety & environment",
  teamwork: "Ekip çalışması / Teamwork",
  leadership: "Liderlik / Leadership",
  discipline: "Disiplin ve güvenilirlik / Discipline & reliability",
  communication: "İletişim (İngilizce) / Communication (English)",
  adaptability: "Uyum ve öğrenme / Adaptability",
};
const REASON: Record<string, string> = {
  sign_off: "Ayrılış / Sign-off",
  periodic: "Dönemsel / Periodic",
  promotion: "Terfi / Promotion",
  special: "Özel / Special",
};
const REC: Record<string, string> = {
  promote: "Terfi önerilir / Recommended for promotion",
  re_employ: "Tekrar çalışır / Re-employ",
  not_recommended: "Önerilmez / Not recommended",
};
const SCORE: Record<number, string> = {
  0: "Uygulanamaz / N/A",
  1: "1 – Yetersiz / Poor",
  2: "2 – Geliştirilmeli / Fair",
  3: "3 – Yeterli / Good",
  4: "4 – İyi / Very good",
  5: "5 – Mükemmel / Excellent",
};

export async function downloadAppraisalPdf(a: Appraisal, ctx: { crew?: CrewMember; rank?: Rank; vessel?: Vessel }, includeOfficeNote = false) {
  const name = ctx.crew ? `${ctx.crew.firstName} ${ctx.crew.lastName}` : "";
  const doc = await newDoc("portrait", `Performans ${name}`);
  let y = header(doc, "PERFORMANS DEĞERLENDİRME", "SEAFARER APPRAISAL REPORT");
  y = keyValues(doc, y + 2, [
    ["Personel / Seafarer", name],
    ["Sicil No / Crew No", ctx.crew?.crewNo ?? ""],
    ["Rütbe / Rank", ctx.rank ? `${ctx.rank.code} – ${ctx.rank.name.tr}` : ""],
    ["Gemi / Vessel", ctx.vessel?.name ?? ""],
    ["Dönem / Period", `${d(a.periodFrom)} – ${d(a.periodTo)}`],
    ["Sebep / Reason", REASON[a.reason]],
    ["Değerlendiren / Evaluator", a.evaluatorName],
    ["Tarih / Date", d(a.createdAt)],
  ]);
  y = section(doc, y + 2, "Kriterler / Criteria");
  y = table(
    doc,
    y,
    [
      { title: "Kriter / Criterion", width: 62 },
      { title: "Puan / Score", width: 38 },
    ],
    [...CRITERIA.map((c) => [CRIT[c], SCORE[a.scores[c]] ?? String(a.scores[c])]), ["ORTALAMA / AVERAGE", `${a.overall.toFixed(1)} / 5`]],
    { boldLastRow: true },
  );

  // Öneri şeridi
  const w = pageW(doc) - 2 * M;
  doc.setFillColor(...(a.recommendation === "not_recommended" ? ([150, 40, 40] as [number, number, number]) : BRAND.ink));
  doc.rect(M, y, w, 10, "F");
  setText(doc, 9.5, true, [255, 255, 255]);
  doc.text(`Öneri / Recommendation: ${REC[a.recommendation]}`, M + 4, y + 6.5);
  y += 15;

  const text = (title: string, body?: string) => {
    if (!body) return;
    y = section(doc, y, title);
    setText(doc, 9);
    const lines = doc.splitTextToSize(body, w) as string[];
    doc.text(lines, M, y);
    y += lines.length * 4.4 + 3;
  };
  text("Güçlü yönler / Strengths", a.strengths);
  text("Geliştirilmesi gerekenler / Areas for improvement", a.improvements);
  text("Önerilen eğitim / Recommended training", a.training);
  text(
    "Personelin görüşü / Seafarer's comment",
    a.crewAck ? `${a.crewAck.comment ?? "Okudum. / Read and acknowledged."} (${d(a.crewAck.at)})` : "Henüz okunmadı. / Not yet acknowledged.",
  );
  if (includeOfficeNote && a.officeNote) text("Ofis notu / Office note", `${a.officeNote.note} (${a.officeNote.by}, ${d(a.officeNote.at)})`);
  signatures(doc, y + 4, ["Değerlendiren / Evaluator", "Personel / Seafarer", "Ofis / Office"]);
  footers(doc, "Performans değerlendirme");
  download(doc, `Performans-${asciiName(name)}-${a.periodTo}.pdf`);
}
