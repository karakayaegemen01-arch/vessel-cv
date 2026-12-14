// Belge yükleme (personel) ve Belge Onay Merkezi (ofis) iş kuralları.
// Personelin yüklediği belge "onay bekliyor" olarak girer; profil ve radarlara yalnızca onaylanınca yansır.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { AttachedFile, CrewDocument, CrewIdentity, CrewMember, DocumentExtraction, DocumentTypeCode } from "@/domain/types";
import { todayIso } from "@/lib/utils";
import { notifyUsers, officeUsers, userOfCrew } from "@/modules/comms/audience";

export interface DocumentInput {
  crewId: string;
  type: DocumentTypeCode;
  title: string;
  documentNo: string;
  issuedAt: string;
  expiresAt: string | null;
  issuingAuthority: string;
  file?: AttachedFile;
  /** Yenileme ise eski belge */
  replacesDocumentId?: string;
  /** Belgeden otomatik okunan ek bilgiler (kişi + profile işlenecek kimlik alanları) */
  extracted?: DocumentExtraction;
}

const norm = (s: string) =>
  s
    .toLocaleUpperCase("tr-TR")
    .replace(/İ/g, "I")
    .replace(/Ş/g, "S")
    .replace(/Ğ/g, "G")
    .replace(/Ü/g, "U")
    .replace(/Ö/g, "O")
    .replace(/Ç/g, "C")
    .replace(/[^A-Z]/g, "");

/** Belgedeki kişi bilgisi profil ile uyuşmuyor mu? (ofise uyarı olarak gösterilir) */
export function personMismatches(x: DocumentExtraction | undefined, crew: CrewMember | null | undefined): ("name" | "birthDate")[] {
  if (!x?.person || !crew) return [];
  const out: ("name" | "birthDate")[] = [];
  const { surname, givenNames, birthDate } = x.person;
  if (surname && norm(surname) !== norm(crew.lastName)) out.push("name");
  else if (givenNames && !norm(givenNames).startsWith(norm(crew.firstName).slice(0, 3))) out.push("name");
  if (birthDate && birthDate !== crew.birthDate) out.push("birthDate");
  return out;
}

/** Onayda profile işlenecek kimlik alanları: yalnızca profilde boş olan ya da farklı olanlar */
export function identityChanges(x: DocumentExtraction | undefined, crew: CrewMember | null | undefined) {
  if (!x?.identity || !crew) return [] as { key: keyof CrewIdentity; from?: string; to: string }[];
  return (Object.entries(x.identity) as [keyof CrewIdentity, string | undefined][])
    .filter(([k, v]) => v && v !== crew.identity?.[k])
    .map(([k, v]) => ({ key: k, from: crew.identity?.[k], to: v! }));
}

export async function submitDocument(input: DocumentInput, submittedByUserId: string, submitterName: string) {
  const repos = getRepositories();
  const doc = await repos.documents.create({
    ...input,
    status: "pending_review",
    submittedAt: new Date().toISOString(),
    submittedByUserId,
  });
  const users = await repos.users.list();
  await notifyUsers(
    officeUsers(users).map((u) => u.id),
    "document",
    { tr: "Onay bekleyen yeni belge", en: "New document awaiting approval" },
    { tr: `${submitterName}: ${input.title}`, en: `${submitterName}: ${input.title}` },
    "/office/approvals",
  );
  notifyDataChanged();
  return doc;
}

export type ReviewPatch = Pick<CrewDocument, "title" | "documentNo" | "issuedAt" | "expiresAt" | "issuingAuthority">;

/** Onay: yenilemede eski kaydın üzerine yazılır (radar ve profil otomatik güncellenir), yeni belgede durum "onaylı" olur. */
export async function approveDocument(docId: string, patch: ReviewPatch, reviewer: string, applyIdentity = true) {
  const repos = getRepositories();
  const all = await repos.documents.list({ includePending: true });
  const doc = all.find((d) => d.id === docId);
  if (!doc) throw new Error("Belge bulunamadı");
  const status = patch.expiresAt && patch.expiresAt < todayIso() ? "expired" : "approved";
  const reviewed = { reviewedAt: new Date().toISOString(), reviewedBy: reviewer, reviewNote: undefined };
  const old = doc.replacesDocumentId ? all.find((d) => d.id === doc.replacesDocumentId) : undefined;
  if (old) {
    await repos.documents.update(old.id, { ...patch, file: doc.file ?? old.file, status, ...reviewed });
    await repos.documents.remove(doc.id);
  } else {
    await repos.documents.update(doc.id, { ...patch, status, ...reviewed });
  }
  // Belgeden okunan kimlik bilgileri (T.C. kimlik no, doğum yeri, sicil limanı/no...) profile işlenir
  if (applyIdentity && doc.extracted?.identity) {
    const crew = await repos.crew.getById(doc.crewId);
    const changes = identityChanges(doc.extracted, crew);
    if (crew && changes.length) await repos.crew.update(crew.id, { identity: { ...crew.identity, ...Object.fromEntries(changes.map((c) => [c.key, c.to])) } });
  }
  const user = userOfCrew(await repos.users.list(), doc.crewId);
  if (user)
    await notifyUsers(
      [user.id],
      "document",
      { tr: "Belgeniz onaylandı", en: "Your document was approved" },
      { tr: `${patch.title} profilinize işlendi.`, en: `${patch.title} has been added to your profile.` },
      "/portal/documents",
    );
  notifyDataChanged();
}

export async function rejectDocument(docId: string, note: string, reviewer: string) {
  const repos = getRepositories();
  const doc = (await repos.documents.list({ includePending: true })).find((d) => d.id === docId);
  if (!doc) throw new Error("Belge bulunamadı");
  await repos.documents.update(docId, { status: "rejected", reviewNote: note, reviewedAt: new Date().toISOString(), reviewedBy: reviewer });
  const user = userOfCrew(await repos.users.list(), doc.crewId);
  if (user)
    await notifyUsers(
      [user.id],
      "document",
      { tr: "Belgeniz reddedildi", en: "Your document was rejected" },
      { tr: `${doc.title}. Gerekçe: ${note}`, en: `${doc.title}. Reason: ${note}` },
      "/portal/documents",
    );
  notifyDataChanged();
}

/** Personel onay bekleyen ya da reddedilen kendi yüklemesini silebilir */
export async function withdrawDocument(docId: string) {
  await getRepositories().documents.remove(docId);
  notifyDataChanged();
}
