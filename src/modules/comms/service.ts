// Duyurular, QMS, talepler, mesajlar ve anonim şikayet iş kuralları.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { AttachedFile, ComplaintCategory, ComplaintStatus, CrewRequest, RequestType, User } from "@/domain/types";
import { sha256 } from "@/lib/sha256";
import { audienceUsers, notifyUsers, officeUsers, userOfCrew } from "./audience";

// ---------- Duyurular ----------

export async function publishAnnouncement(input: { title: string; body: string; pinned: boolean; vesselIds: string[] }, author: User) {
  const repos = getRepositories();
  // Ofis Türkçe yazar; İngilizce görünümde de aynı metin gösterilir
  const a = await repos.announcements.create({
    title: { tr: input.title, en: input.title },
    body: { tr: input.body, en: input.body },
    pinned: input.pinned,
    vesselIds: input.vesselIds,
    publishedAt: new Date().toISOString(),
    authorName: author.fullName,
    reads: {},
  });
  const [users, assignments] = await Promise.all([repos.users.list(), repos.assignments.list()]);
  await notifyUsers(
    audienceUsers(users, assignments, input.vesselIds).map((u) => u.id),
    "announcement",
    { tr: "Yeni duyuru", en: "New announcement" },
    { tr: input.title, en: input.title },
    "/portal/home",
  );
  notifyDataChanged();
  return a;
}

export async function togglePin(id: string, pinned: boolean) {
  await getRepositories().announcements.update(id, { pinned });
  notifyDataChanged();
}

export async function deleteAnnouncement(id: string) {
  await getRepositories().announcements.remove(id);
  notifyDataChanged();
}

export async function markAnnouncementsRead(ids: string[], userId: string) {
  const repos = getRepositories();
  for (const id of ids) await repos.announcements.markRead(id, userId);
}

// ---------- QMS ----------

export async function publishQms(
  input: { code: string; title: string; revision: string; summary: string; file?: AttachedFile; vesselIds: string[] },
  author: User,
) {
  const repos = getRepositories();
  await repos.qms.create({ ...input, publishedAt: new Date().toISOString(), publishedBy: author.fullName, acks: {} });
  const [users, assignments] = await Promise.all([repos.users.list(), repos.assignments.list()]);
  await notifyUsers(
    audienceUsers(users, assignments, input.vesselIds).map((u) => u.id),
    "qms",
    { tr: "Okuyup onaylamanız gereken QMS dokümanı", en: "QMS document to read and acknowledge" },
    { tr: `${input.code} ${input.title} (${input.revision})`, en: `${input.code} ${input.title} (${input.revision})` },
    "/portal/portalQms",
  );
  notifyDataChanged();
}

export async function acknowledgeQms(id: string, userId: string) {
  await getRepositories().qms.acknowledge(id, userId);
  notifyDataChanged();
}

export async function archiveQms(id: string, archived: boolean) {
  await getRepositories().qms.update(id, { archived });
  notifyDataChanged();
}

/** Henüz onaylamayanlara hatırlatma bildirimi */
export async function remindQms(id: string, userIds: string[]) {
  const doc = (await getRepositories().qms.list()).find((d) => d.id === id);
  if (!doc) return;
  await notifyUsers(
    userIds,
    "qms",
    { tr: "Hatırlatma: QMS dokümanı onayınızı bekliyor", en: "Reminder: QMS document awaiting your acknowledgement" },
    { tr: `${doc.code} ${doc.title}`, en: `${doc.code} ${doc.title}` },
    "/portal/portalQms",
  );
  notifyDataChanged();
}

// ---------- Talepler ----------

export async function submitCrewRequest(input: { crewId: string; type: RequestType; requestedDate: string; note: string }, user: User) {
  const repos = getRepositories();
  await repos.requests.create({ ...input, requestedByUserId: user.id });
  const users = await repos.users.list();
  const typeTr: Record<RequestType, string> = {
    sign_off: "Ayrılış (izin) talebi",
    sign_on: "Gemiye katılım talebi",
    master_change: "Değişim talebi",
    other: "Talep",
  };
  const typeEn: Record<RequestType, string> = { sign_off: "Sign-off request", sign_on: "Sign-on request", master_change: "Change request", other: "Request" };
  await notifyUsers(
    officeUsers(users).map((u) => u.id),
    "request",
    { tr: `Yeni ${typeTr[input.type].toLocaleLowerCase("tr")}`, en: `New ${typeEn[input.type].toLowerCase()}` },
    { tr: `${user.fullName}: ${input.note}`, en: `${user.fullName}: ${input.note}` },
    "/office/requests",
  );
  notifyDataChanged();
}

export async function respondRequest(request: CrewRequest, status: "approved" | "rejected", note: string, responder: User) {
  const repos = getRepositories();
  await repos.requests.update(request.id, { status, responseNote: note, respondedAt: new Date().toISOString(), respondedBy: responder.fullName });
  const users = await repos.users.list();
  // Kaptanın talebiyse kaptana, değilse personelin kendisine bildirim
  const target = request.type === "master_change" ? users.find((u) => u.id === request.requestedByUserId) : userOfCrew(users, request.crewId);
  if (target)
    await notifyUsers(
      [target.id],
      "request",
      status === "approved" ? { tr: "Talebiniz onaylandı", en: "Your request was approved" } : { tr: "Talebiniz reddedildi", en: "Your request was rejected" },
      { tr: note, en: note },
      target.role === "crew" ? "/portal/portalRequests" : "/office/dashboard",
    );
  notifyDataChanged();
}

export async function withdrawRequest(id: string) {
  await getRepositories().requests.update(id, { status: "rejected", responseNote: "Personel tarafından geri çekildi" });
  notifyDataChanged();
}

// ---------- Mesajlar ----------

export async function sendMessage(input: { crewId: string; body: string; file?: AttachedFile }, sender: User, fromOffice: boolean) {
  const repos = getRepositories();
  await repos.messages.create({ crewId: input.crewId, body: input.body, file: input.file, fromUserId: sender.id, fromName: sender.fullName, fromOffice });
  const users = await repos.users.list();
  const preview = input.body.length > 80 ? input.body.slice(0, 80) + "…" : input.body || input.file?.name || "";
  if (fromOffice) {
    const u = userOfCrew(users, input.crewId) ?? users.find((x) => x.role === "vessel" && x.vesselId === input.crewId);
    if (u)
      await notifyUsers(
        [u.id],
        "message",
        { tr: "Ofisten yeni mesaj", en: "New message from the office" },
        { tr: preview, en: preview },
        u.role === "crew" ? "/portal/messages" : "/office/inbox",
      );
  } else {
    await notifyUsers(
      officeUsers(users).map((u) => u.id),
      "message",
      { tr: `${sender.fullName} mesaj gönderdi`, en: `${sender.fullName} sent a message` },
      { tr: preview, en: preview },
      `/office/inbox?crew=${input.crewId}`,
    );
  }
  notifyDataChanged();
}

export async function markConversationRead(crewId: string, readerIsOffice: boolean) {
  await getRepositories().messages.markRead(crewId, readerIsOffice);
  notifyDataChanged();
}

// ---------- Anonim şikayet ----------

/** Kullanıcıdan tek yönlü sahip anahtarı: geriye kullanıcıya çevrilemez, yalnızca "Şikayetlerim" için */
export function complaintOwnerKey(userId: string) {
  return sha256(`vessel-cv:complaint-owner:${userId}`);
}

/** Gönderen bilgisi alınmaz; yalnızca tek yönlü sahip anahtarı saklanır. */
export async function submitComplaint(input: { category: ComplaintCategory; subject: string; body: string; ownerKey: string }) {
  const repos = getRepositories();
  const c = await repos.complaints.create(input);
  const users = await repos.users.list();
  // Şikayetleri yalnızca Admin okur
  await notifyUsers(
    users.filter((u) => u.role === "admin").map((u) => u.id),
    "complaint",
    { tr: "Yeni anonim şikayet", en: "New anonymous complaint" },
    { tr: input.subject, en: input.subject },
    "/office/complaints",
  );
  notifyDataChanged();
  return c;
}

export async function replyComplaint(id: string, body: string, fromOffice: boolean, status?: ComplaintStatus) {
  const repos = getRepositories();
  const c = (await repos.complaints.list()).find((x) => x.id === id);
  if (!c) return;
  await repos.complaints.update(id, {
    replies: [...c.replies, { fromOffice, body, createdAt: new Date().toISOString() }],
    status: status ?? (fromOffice && c.status === "new" ? "reviewing" : c.status),
  });
  notifyDataChanged();
}

export async function setComplaintStatus(id: string, status: ComplaintStatus) {
  await getRepositories().complaints.update(id, { status });
  notifyDataChanged();
}
