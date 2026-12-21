// Performans değerlendirmesi: gemi hesabı (kaptan) veya ofis doldurur, personel okuyup görüşünü ekler.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { Appraisal, User } from "@/domain/types";
import { overallOf } from "./criteria";

const REC_TR = { promote: "terfi önerisi", re_employ: "tekrar çalışır", not_recommended: "önerilmiyor" };
const REC_EN = { promote: "recommended for promotion", re_employ: "re-employ", not_recommended: "not recommended" };

export async function createAppraisal(input: Omit<Appraisal, "id" | "createdAt" | "overall" | "createdByUserId" | "evaluatorRole">, by: User) {
  const repos = getRepositories();
  const a = await repos.appraisals.create({
    ...input,
    overall: overallOf(input.scores),
    createdByUserId: by.id,
    evaluatorRole: by.role === "vessel" ? "master" : "office",
  });
  const [users, crew] = await Promise.all([repos.users.list(), repos.crew.getById(input.crewId)]);
  const name = crew ? `${crew.firstName} ${crew.lastName}` : "";
  const crewUser = users.find((u) => u.crewMemberId === input.crewId && u.active !== false);
  if (crewUser)
    await repos.notifications.create({
      userId: crewUser.id,
      type: "appraisal",
      title: { tr: "Yeni performans değerlendirmesi", en: "New performance appraisal" },
      body: { tr: "Değerlendirmenizi okuyup görüşünüzü ekleyebilirsiniz.", en: "Read your appraisal and add your comment." },
      link: "/portal/appraisals",
    });
  if (by.role === "vessel")
    for (const u of users.filter((x) => (x.role === "admin" || x.role === "crewing") && x.active !== false))
      await repos.notifications.create({
        userId: u.id,
        type: "appraisal",
        title: { tr: `Değerlendirme: ${name}`, en: `Appraisal: ${name}` },
        body: {
          tr: `${by.fullName} • ortalama ${a.overall.toFixed(1)} • ${REC_TR[a.recommendation]}`,
          en: `${by.fullName} • average ${a.overall.toFixed(1)} • ${REC_EN[a.recommendation]}`,
        },
        link: "/office/appraisals",
      });
  notifyDataChanged();
  return a;
}

export async function acknowledgeAppraisal(a: Appraisal, comment: string) {
  const repos = getRepositories();
  await repos.appraisals.update(a.id, { crewAck: { at: new Date().toISOString(), comment: comment.trim() || undefined } });
  if (comment.trim()) {
    const [users, crew] = await Promise.all([repos.users.list(), repos.crew.getById(a.crewId)]);
    const name = crew ? `${crew.firstName} ${crew.lastName}` : "";
    const targets = users.filter((u) => ((u.role === "admin" || u.role === "crewing") && u.active !== false) || u.id === a.createdByUserId);
    for (const u of targets)
      await repos.notifications.create({
        userId: u.id,
        type: "appraisal",
        title: { tr: `${name} değerlendirmesine görüş ekledi`, en: `${name} commented on the appraisal` },
        body: { tr: comment.trim(), en: comment.trim() },
        link: "/office/appraisals",
      });
  }
  notifyDataChanged();
}

export async function saveOfficeNote(a: Appraisal, note: string, by: string) {
  await getRepositories().appraisals.update(a.id, { officeNote: note.trim() ? { note: note.trim(), by, at: new Date().toISOString() } : undefined });
  notifyDataChanged();
}
