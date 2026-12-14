// Crew change iş kuralları: ayrılış planlama, yerine personel atama ve bildirimler.
// UI bu servisi çağırır; servis yalnızca repository arayüzlerini kullanır (Faz 6'da değişmez).
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { LocalizedText, MasterRequestReason, SignOffReason } from "@/domain/types";

export interface PlanSignOffInput {
  assignmentId: string;
  signOffDate: string; // YYYY-MM-DD
  port: string;
  reason: SignOffReason;
  note: string;
  /** Yerine gelecek personel belliyse havuzdan seçilen kişi */
  reliefCrewId?: string;
  /** Sadece yerine personel atanıyorsa ayrılan kişiye tekrar "ayrılışınız planlandı" bildirimi gitmesin */
  reliefOnly?: boolean;
}

const REASON_TEXT: Record<SignOffReason, LocalizedText> = {
  contract_end: { tr: "Kontrat bitimi", en: "End of contract" },
  personal: { tr: "Kişisel / ailevi sebepler", en: "Personal / family reasons" },
  medical: { tr: "Sağlık sebebi", en: "Medical reasons" },
  company: { tr: "Şirket kararı / rotasyon", en: "Company decision / rotation" },
  disciplinary: { tr: "Disiplin", en: "Disciplinary" },
  other: { tr: "Diğer", en: "Other" },
};

export function reasonText(reason: SignOffReason) {
  return REASON_TEXT[reason];
}

function trDate(iso: string, locale: "tr" | "en") {
  return new Date(iso + "T00:00:00").toLocaleDateString(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export async function planSignOff(input: PlanSignOffInput) {
  const repos = getRepositories();
  const [assignments, users, vessels, crew, ranks, openRequests] = await Promise.all([
    repos.assignments.list(),
    repos.users.list(),
    repos.vessels.list(),
    repos.crew.list(),
    repos.reference.listRanks(),
    repos.requests.list({ status: "open" }),
  ]);

  const assignment = assignments.find((a) => a.id === input.assignmentId);
  if (!assignment) throw new Error("Görev bulunamadı");
  const vessel = vessels.find((v) => v.id === assignment.vesselId);
  const rank = ranks.find((r) => r.id === assignment.rankId);
  const leaving = crew.find((c) => c.id === assignment.crewId);
  const relief = input.reliefCrewId ? crew.find((c) => c.id === input.reliefCrewId) : undefined;
  const reason = REASON_TEXT[input.reason];
  const noteTr = input.note ? ` Açıklama: ${input.note}` : "";
  const noteEn = input.note ? ` Note: ${input.note}` : "";
  const vesselName = vessel?.name ?? "";

  // 1) Ayrılan personelin görevini güncelle
  await repos.assignments.update(assignment.id, {
    plannedSignOffDate: input.signOffDate,
    signOffPort: input.port,
    signOffReason: input.reason,
    signOffNote: input.note || undefined,
  });

  // 2) Varsa açık sign-off talebini onaylandı olarak kapat
  for (const r of openRequests.filter((x) => x.crewId === assignment.crewId && (x.type === "sign_off" || x.type === "master_change"))) {
    await repos.requests.update(r.id, { status: "approved", responseNote: reason.tr });
  }

  // 3) Ayrılan personele bildirim
  const leavingUser = users.find((u) => u.crewMemberId === assignment.crewId && u.role === "crew") ?? users.find((u) => u.crewMemberId === assignment.crewId);
  if (leavingUser && !input.reliefOnly) {
    await repos.notifications.create({
      userId: leavingUser.id,
      type: "contract",
      title: { tr: "Ayrılışınız planlandı", en: "Your sign-off has been planned" },
      body: {
        tr: `${vesselName} gemisinden ${trDate(input.signOffDate, "tr")} tarihinde ${input.port} limanında ayrılmanız planlandı. Sebep: ${reason.tr}.${noteTr}`,
        en: `Your sign-off from ${vesselName} is planned on ${trDate(input.signOffDate, "en")} at ${input.port}. Reason: ${reason.en}.${noteEn}`,
      },
      link: "/portal/assignments",
    });
  }

  // 4a) Zaten planlanmış bir rölyef varsa katılış tarihini ve limanı yeni plana eşitle
  const existingRelief = assignments.find((a) => a.status === "planned" && a.relievesAssignmentId === assignment.id);
  if (existingRelief) {
    await repos.assignments.update(existingRelief.id, { signOnDate: input.signOffDate, signOnPort: input.port });
  }

  // 4) Yerine gelecek personel belliyse planlı görev oluştur ve ona bildirim gönder
  if (relief && !existingRelief) {
    await repos.assignments.create({
      crewId: relief.id,
      vesselId: assignment.vesselId,
      rankId: assignment.rankId,
      status: "planned",
      signOnDate: input.signOffDate,
      signOnPort: input.port,
      plannedSignOffDate: null,
      signOffPort: null,
      actualSignOffDate: null,
      contractId: null,
      relievesAssignmentId: assignment.id,
    });
    const reliefUser = users.find((u) => u.crewMemberId === relief.id && u.role === "crew") ?? users.find((u) => u.crewMemberId === relief.id);
    if (reliefUser) {
      await repos.notifications.create({
        userId: reliefUser.id,
        type: "contract",
        title: { tr: "Yeni görev: gemiye katılımınız planlandı", en: "New assignment: your joining is planned" },
        body: {
          tr: `${vesselName} gemisine ${rank?.code ?? ""} olarak ${trDate(input.signOffDate, "tr")} tarihinde ${input.port} limanında katılmanız planlandı. Uçak biletiniz ofis tarafından iletilecek.`,
          en: `You are planned to join ${vesselName} as ${rank?.code ?? ""} on ${trDate(input.signOffDate, "en")} at ${input.port}. The office will send your flight ticket.`,
        },
        link: "/portal/assignments",
      });
    }
  }

  // 5) Geminin kaptanını bilgilendir (ayrılan kaptanın kendisi değilse)
  const masterUser = users.find((u) => u.role === "master" && u.vesselId === assignment.vesselId);
  if (masterUser && masterUser.crewMemberId !== assignment.crewId) {
    const who = `${leaving?.firstName ?? ""} ${leaving?.lastName ?? ""}`.trim();
    const reliefName = relief ? `${relief.firstName} ${relief.lastName}` : null;
    await repos.notifications.create({
      userId: masterUser.id,
      type: "contract",
      title: { tr: `Crew change planlandı: ${rank?.code ?? ""} ${who}`, en: `Crew change planned: ${rank?.code ?? ""} ${who}` },
      body: {
        tr: `${trDate(input.signOffDate, "tr")} · ${input.port}. ${reliefName ? `Yerine ${reliefName} katılacak.` : "Yerine gelecek personel henüz belli değil."}`,
        en: `${trDate(input.signOffDate, "en")} · ${input.port}. ${reliefName ? `${reliefName} will relieve.` : "Relief not yet decided."}`,
      },
      link: "/office/dashboard",
    });
  }

  notifyDataChanged();
}

/** Değişim programından: ayrılışı belli olan personelin yerine aynı rütbeden personel atar */
export async function assignRelief(offAssignmentId: string, reliefCrewId: string) {
  const a = (await getRepositories().assignments.list()).find((x) => x.id === offAssignmentId);
  if (!a || !a.plannedSignOffDate) throw new Error("Görev bulunamadı");
  await planSignOff({
    assignmentId: a.id,
    signOffDate: a.plannedSignOffDate,
    port: a.signOffPort ?? "",
    reason: a.signOffReason ?? "contract_end",
    note: a.signOffNote ?? "",
    reliefCrewId,
    reliefOnly: true,
  });
}

const MASTER_REASON_TEXT: Record<MasterRequestReason, LocalizedText> = {
  contract_end: { tr: "Kontrat bitimi", en: "End of contract" },
  crew_request: { tr: "Personelin isteği üzerine", en: "At the crew member's request" },
  incompetent: { tr: "Yetersiz personel", en: "Insufficient performance" },
  medical: { tr: "Sağlık sebebi", en: "Medical reasons" },
  disciplinary: { tr: "Disiplin", en: "Disciplinary" },
  other: { tr: "Diğer", en: "Other" },
};

export interface MasterChangeRequestInput {
  assignmentId: string;
  masterUserId: string;
  requestedDate: string;
  reason: MasterRequestReason;
  note: string;
}

/** Kaptanın, gemisindeki bir personel için ofise ayrılış/değişim talebi göndermesi */
export async function sendMasterChangeRequest(input: MasterChangeRequestInput) {
  const repos = getRepositories();
  const [assignments, users, vessels, crew, ranks] = await Promise.all([
    repos.assignments.list(),
    repos.users.list(),
    repos.vessels.list(),
    repos.crew.list(),
    repos.reference.listRanks(),
  ]);
  const assignment = assignments.find((a) => a.id === input.assignmentId);
  if (!assignment) throw new Error("Görev bulunamadı");
  const person = crew.find((c) => c.id === assignment.crewId);
  const vessel = vessels.find((v) => v.id === assignment.vesselId);
  const rank = ranks.find((r) => r.id === assignment.rankId);
  const reason = MASTER_REASON_TEXT[input.reason];
  const who = `${person?.firstName ?? ""} ${person?.lastName ?? ""}`.trim();

  await repos.requests.create({
    crewId: assignment.crewId,
    type: "master_change",
    requestedDate: input.requestedDate,
    note: input.note,
    requestedByUserId: input.masterUserId,
    masterReason: input.reason,
  });

  const noteTr = input.note ? ` Not: ${input.note}` : "";
  const noteEn = input.note ? ` Note: ${input.note}` : "";
  for (const u of users.filter((x) => x.role === "admin" || x.role === "crewing")) {
    await repos.notifications.create({
      userId: u.id,
      type: "request",
      title: {
        tr: `Kaptan değişim talebi: ${rank?.code ?? ""} ${who}`,
        en: `Master's change request: ${rank?.code ?? ""} ${who}`,
      },
      body: {
        tr: `${vessel?.name ?? ""} · istenen ayrılış ${trDate(input.requestedDate, "tr")} · sebep: ${reason.tr}.${noteTr}`,
        en: `${vessel?.name ?? ""} · requested sign-off ${trDate(input.requestedDate, "en")} · reason: ${reason.en}.${noteEn}`,
      },
      link: `/office/fleet/${assignment.vesselId}`,
    });
  }
  notifyDataChanged();
}
