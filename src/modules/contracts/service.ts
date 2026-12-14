// Gemiye atama, kontrat oluşturma ve gemiye katılış (sign-on) iş kuralları.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { AttachedFile, Contract, SigningStatus } from "@/domain/types";

export function addMonths(iso: string, months: number) {
  const d = new Date(iso + "T00:00:00");
  const whole = Math.floor(months);
  d.setMonth(d.getMonth() + whole);
  d.setDate(d.getDate() + Math.round((months - whole) * 30));
  return d.toISOString().slice(0, 10);
}

function fmt(iso: string, locale: "tr" | "en") {
  return new Date(iso + "T00:00:00").toLocaleDateString(locale === "tr" ? "tr-TR" : "en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

export interface AssignInput {
  crewId: string;
  vesselId: string;
  rankId: string;
  signOnDate: string;
  signOnPort: string;
  durationMonths: number;
  basicWage: number;
  /** Taban ücret (ücret dökümü için) */
  baseWage?: number;
  currency: Contract["currency"];
  relievesAssignmentId?: string;
  signedFile?: AttachedFile;
  /** Ayrılış planlamasında oluşan, kontratı olmayan planlı görev */
  existingAssignmentId?: string;
}

export async function assignWithContract(input: AssignInput) {
  const repos = getRepositories();
  const endDate = addMonths(input.signOnDate, input.durationMonths);
  const contract = await repos.contracts.create({
    crewId: input.crewId,
    vesselId: input.vesselId,
    rankId: input.rankId,
    startDate: input.signOnDate,
    endDate,
    durationMonths: input.durationMonths,
    basicWage: input.basicWage,
    baseWage: input.baseWage,
    currency: input.currency,
    status: "draft",
    signing: input.signedFile ? { officeFile: input.signedFile, officeSignedAt: new Date().toISOString() } : undefined,
    createdAt: new Date().toISOString(),
  });

  const fields = {
    crewId: input.crewId,
    vesselId: input.vesselId,
    rankId: input.rankId,
    status: "planned" as const,
    signOnDate: input.signOnDate,
    signOnPort: input.signOnPort,
    plannedSignOffDate: endDate,
    signOffPort: null,
    actualSignOffDate: null,
    contractId: contract.id,
    relievesAssignmentId: input.relievesAssignmentId,
  };
  const assignment = input.existingAssignmentId ? await repos.assignments.update(input.existingAssignmentId, fields) : await repos.assignments.create(fields);

  // Yerine gelinen personelin ayrılış tarihi yoksa katılış gününe eşitle
  if (input.relievesAssignmentId) {
    const all = await repos.assignments.list();
    const relieved = all.find((a) => a.id === input.relievesAssignmentId);
    if (relieved && relieved.plannedSignOffDate !== input.signOnDate) {
      await repos.assignments.update(relieved.id, { plannedSignOffDate: input.signOnDate, signOffPort: input.signOnPort });
    }
  }

  const [users, vessels, ranks] = await Promise.all([repos.users.list(), repos.vessels.list(), repos.reference.listRanks()]);
  const vessel = vessels.find((v) => v.id === input.vesselId);
  const rank = ranks.find((r) => r.id === input.rankId);
  const crewUser = users.find((u) => u.crewMemberId === input.crewId);
  if (crewUser) {
    await repos.notifications.create({
      userId: crewUser.id,
      type: "contract",
      title: { tr: "Yeni kontrat ve görev", en: "New contract and assignment" },
      body: {
        tr: `${vessel?.name} · ${rank?.code} · ${fmt(input.signOnDate, "tr")} tarihinde ${input.signOnPort} limanında katılış, ${input.durationMonths} ay.`,
        en: `${vessel?.name} · ${rank?.code} · joining ${input.signOnPort} on ${fmt(input.signOnDate, "en")}, ${input.durationMonths} months.`,
      },
      link: "/portal/home",
    });
  }
  const master = users.find((u) => u.role === "master" && u.vesselId === input.vesselId && u.crewMemberId !== input.crewId);
  if (master) {
    await repos.notifications.create({
      userId: master.id,
      type: "contract",
      title: { tr: "Gemiye yeni personel planlandı", en: "New crew planned for your vessel" },
      body: {
        tr: `${rank?.code} ${crewUser?.fullName ?? ""} · ${fmt(input.signOnDate, "tr")} · ${input.signOnPort}`,
        en: `${rank?.code} ${crewUser?.fullName ?? ""} · ${fmt(input.signOnDate, "en")} · ${input.signOnPort}`,
      },
      link: "/office/dashboard",
    });
  }
  notifyDataChanged();
  return { contract, assignment };
}

/** Personel gemiye katıldı: görev "gemide", kontrat "aktif"; yerine geldiği kişi izne ayrılır. */
export async function confirmSignOn(assignmentId: string, date: string) {
  const repos = getRepositories();
  const [assignments, contracts] = await Promise.all([repos.assignments.list(), repos.contracts.list()]);
  const a = assignments.find((x) => x.id === assignmentId);
  if (!a) throw new Error("Assignment not found");
  const k = contracts.find((x) => x.id === a.contractId);
  const end = k ? addMonths(date, k.durationMonths) : a.plannedSignOffDate;

  await repos.assignments.update(a.id, { status: "onboard", signOnDate: date, plannedSignOffDate: end });
  if (k) await repos.contracts.update(k.id, { status: "active", startDate: date, endDate: end ?? k.endDate });
  await repos.crew.update(a.crewId, { status: "onboard" });

  if (a.relievesAssignmentId) {
    const old = assignments.find((x) => x.id === a.relievesAssignmentId);
    if (old && old.status === "onboard") {
      await repos.assignments.update(old.id, { status: "completed", actualSignOffDate: date, plannedSignOffDate: date });
      const oldK = contracts.find((x) => x.id === old.contractId);
      if (oldK) await repos.contracts.update(oldK.id, { status: "ended", endDate: date });
      await repos.crew.update(old.crewId, { status: "on_leave" });
    }
  }
  notifyDataChanged();
}

/* ---------------- Çift taraflı imza ---------------- */

export function signingStatus(k: Contract): SigningStatus {
  if (k.signing?.officeFile && k.signing?.crewFile) return "valid";
  if (k.signing?.officeFile) return "at_vessel";
  return "preparing";
}

async function notifyUsers(userIds: string[], title: { tr: string; en: string }, body: { tr: string; en: string }, link: string) {
  const repos = getRepositories();
  for (const userId of userIds) await repos.notifications.create({ userId, type: "contract", title, body, link });
}

/** Ofis kendi imzalı kontratı yükler → kontrat gemiye (kaptana) gönderilmiş olur */
export async function uploadOfficeSigned(k: Contract, file: AttachedFile, by: string) {
  const repos = getRepositories();
  await repos.contracts.update(k.id, { signing: { ...k.signing, officeFile: file, officeSignedAt: new Date().toISOString(), officeSignedBy: by } });
  const [users, crew, vessels] = await Promise.all([repos.users.list(), repos.crew.getById(k.crewId), repos.vessels.list()]);
  const vessel = vessels.find((v) => v.id === k.vesselId);
  const name = crew ? `${crew.firstName} ${crew.lastName}` : "";
  const master = users.filter((u) => u.role === "master" && u.vesselId === k.vesselId).map((u) => u.id);
  await notifyUsers(
    master,
    { tr: `İmza bekleyen kontrat: ${name}`, en: `Contract awaiting signature: ${name}` },
    {
      tr: `Ofis imzalı kontrat gemiye gönderildi. Personele imzalatıp imzalı halini sisteme yükleyin.`,
      en: `The office-signed contract has been sent to the vessel. Have it signed by the crew member and upload it.`,
    },
    "/office/contracts",
  );
  const crewUser = users.filter((u) => u.crewMemberId === k.crewId && u.role === "crew").map((u) => u.id);
  await notifyUsers(
    crewUser,
    { tr: "Kontratınız imzaya hazır", en: "Your contract is ready to sign" },
    {
      tr: `${vessel?.name ?? ""} kontratınız ofis tarafından imzalandı ve kaptana gönderildi.`,
      en: `Your ${vessel?.name ?? ""} contract was signed by the office and sent to the master.`,
    },
    "/portal/home",
  );
  notifyDataChanged();
}

/** Gemiden personel imzalı kontrat yüklenir → iki imza tamam: "Kontrat geçerli" */
export async function uploadCrewSigned(k: Contract, file: AttachedFile, by: string) {
  const repos = getRepositories();
  await repos.contracts.update(k.id, { signing: { ...k.signing, crewFile: file, crewSignedAt: new Date().toISOString(), crewUploadedBy: by } });
  if (k.signing?.officeFile && k.extendsContractId) await applyExtension({ ...k, signing: { ...k.signing, crewFile: file } });
  const [users, crew] = await Promise.all([repos.users.list(), repos.crew.getById(k.crewId)]);
  const name = crew ? `${crew.firstName} ${crew.lastName}` : "";
  const office = users.filter((u) => u.role === "admin" || u.role === "crewing").map((u) => u.id);
  await notifyUsers(
    office,
    { tr: `Personel imzalı kontrat geldi: ${name}`, en: `Crew-signed contract received: ${name}` },
    {
      tr: k.signing?.officeFile ? "İki taraf da imzaladı. Kontrat geçerli." : "Ofis imzası henüz yüklenmedi; işlem açık kalacak.",
      en: k.signing?.officeFile ? "Both parties signed. The contract is valid." : "Office signature is still missing; the process stays open.",
    },
    "/office/contracts",
  );
  notifyDataChanged();
}

/** Uzatma: asıl kontratın bitişinden başlayan yeni kontrat hazırlanır (aynı çift imza akışı) */
export async function createExtension(old: Contract, months: number, wage: number, currency: Contract["currency"], baseWage?: number) {
  const repos = getRepositories();
  const start = old.endDate;
  const ext = await repos.contracts.create({
    crewId: old.crewId,
    vesselId: old.vesselId,
    rankId: old.rankId,
    startDate: start,
    endDate: addMonths(start, months),
    durationMonths: months,
    basicWage: wage,
    baseWage,
    currency,
    status: "draft",
    extendsContractId: old.id,
    createdAt: new Date().toISOString(),
  });
  await repos.contracts.update(old.id, { extendedByContractId: ext.id });
  notifyDataChanged();
  return ext;
}

/** İki imza tamamlanan uzatma devreye girer: görev ve ayrılış tarihi uzar */
async function applyExtension(ext: Contract) {
  const repos = getRepositories();
  const [contracts, assignments] = await Promise.all([repos.contracts.list(), repos.assignments.list()]);
  const old = contracts.find((x) => x.id === ext.extendsContractId);
  if (!old) return;
  const a = assignments.find((x) => x.contractId === old.id && x.status === "onboard");
  if (a) {
    await repos.assignments.update(a.id, { contractId: ext.id, plannedSignOffDate: ext.endDate });
    await repos.contracts.update(old.id, { status: "ended" });
    await repos.contracts.update(ext.id, { status: "active" });
  }
}
