import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { AttachedFile, IsmDocument, IsmPeriod } from "@/domain/types";
import { todayIso } from "@/lib/utils";

const NEXT_DAYS: Record<IsmPeriod, number> = { weekly: 7, monthly: 30, quarterly: 91, voyage: 21 };

export function isOverdue(d: IsmDocument) {
  return d.status === "pending" && d.dueDate < todayIso();
}

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export async function submitIsm(doc: IsmDocument, by: string, file: AttachedFile | undefined, note: string) {
  const repos = getRepositories();
  await repos.ism.update(doc.id, {
    status: "submitted",
    submittedAt: new Date().toISOString(),
    submittedBy: by,
    file,
    fileName: file?.name,
    note: note || undefined,
    returnNote: undefined,
  });
  const [users, vessels] = await Promise.all([repos.users.list(), repos.vessels.list()]);
  const vessel = vessels.find((v) => v.id === doc.vesselId);
  for (const u of users.filter((x) => x.role === "admin" || x.role === "crewing")) {
    await repos.notifications.create({
      userId: u.id,
      type: "document",
      title: { tr: `ISM formu gönderildi: ${doc.code}`, en: `ISM form submitted: ${doc.code}` },
      body: { tr: `${vessel?.name} · ${doc.title.tr} · ${by}`, en: `${vessel?.name} · ${doc.title.en} · ${by}` },
      link: "/office/ism",
    });
  }
  notifyDataChanged();
}

/** Ofis onaylar; periyodik formun bir sonraki dönemi otomatik açılır */
export async function reviewIsm(doc: IsmDocument) {
  const repos = getRepositories();
  await repos.ism.update(doc.id, { status: "reviewed", reviewedAt: new Date().toISOString() });
  const base = doc.dueDate > todayIso() ? doc.dueDate : todayIso();
  await repos.ism.create({
    vesselId: doc.vesselId,
    code: doc.code,
    title: doc.title,
    period: doc.period,
    dueDate: addDays(base, NEXT_DAYS[doc.period]),
    status: "pending",
  });
  notifyDataChanged();
}

export async function returnIsm(doc: IsmDocument, reason: string) {
  const repos = getRepositories();
  await repos.ism.update(doc.id, { status: "pending", returnNote: reason });
  const users = await repos.users.list();
  const master = users.find((u) => u.role === "master" && u.vesselId === doc.vesselId);
  if (master) {
    await repos.notifications.create({
      userId: master.id,
      type: "document",
      title: { tr: `ISM formu geri gönderildi: ${doc.code}`, en: `ISM form returned: ${doc.code}` },
      body: { tr: reason, en: reason },
      link: "/office/ism",
    });
  }
  notifyDataChanged();
}

export async function addIsmForm(input: Omit<IsmDocument, "id" | "status">) {
  await getRepositories().ism.create({ ...input, status: "pending" });
  notifyDataChanged();
}
