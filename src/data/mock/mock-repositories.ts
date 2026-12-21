import type { Repositories } from "@/data/contracts/repositories";
import { delay, getDb, persist, resetDb } from "./mock-store";

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Listede id ile bulup yamayı uygular */
function patchIn<T extends { id: string }>(rows: T[], id: string, patch: NoInfer<Partial<T>>, label: string): T {
  const row = rows.find((x) => x.id === id);
  if (!row) throw new Error(`${label} ${id} not found`);
  Object.assign(row, patch);
  persist();
  return row;
}

/** Anonim şikayet takip kodu: ŞK-XXXX-XXXX (karışan harfler yok) */
function trackingCode() {
  const chars = "ABCDEFGHJKLMNPRSTUVYZ23456789";
  const part = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `SK-${part()}-${part()}`;
}

/** Tarayıcı çevrimdışı mı (çevrimdışı yazılanlar kuyruğa alınır) */
function offline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function insert<T extends { id: string }>(rows: T[], row: T): Promise<T> {
  rows.push(row);
  persist();
  return delay(row);
}

function removeFrom<T extends { id: string }>(rows: T[], id: string) {
  const i = rows.findIndex((x) => x.id === id);
  if (i >= 0) rows.splice(i, 1);
  persist();
  return delay(undefined);
}

export function createMockRepositories(): Repositories {
  return {
    users: {
      list: () => delay(getDb().users),
      getById: (id) => delay(getDb().users.find((u) => u.id === id) ?? null),
      create: (input) => insert(getDb().users, { ...input, id: newId("u") }),
      update: async (id, patch) => delay(patchIn(getDb().users, id, patch, "User")),
    },
    crew: {
      list: (filter) => {
        const db = getDb();
        let rows = db.crew;
        if (filter?.status) rows = rows.filter((c) => c.status === filter.status);
        if (filter?.vesselId) {
          const ids = new Set(db.assignments.filter((a) => a.vesselId === filter.vesselId && a.status === "onboard").map((a) => a.crewId));
          rows = rows.filter((c) => ids.has(c.id));
        }
        return delay(rows);
      },
      getById: (id) => delay(getDb().crew.find((c) => c.id === id) ?? null),
      create: (input) => {
        const db = getDb();
        const max = db.crew.reduce((m, c) => Math.max(m, Number(c.crewNo.replace(/\D/g, "")) || 0), 1000);
        return insert(db.crew, { ...input, id: newId("c"), crewNo: `VCV-${max + 7}` });
      },
      update: async (id, patch) => delay(patchIn(getDb().crew, id, patch, "Crew")),
      listSeaService: (crewId) =>
        delay(
          getDb()
            .seaService.filter((s) => !crewId || s.crewId === crewId)
            .sort((a, b) => b.signOn.localeCompare(a.signOn)),
        ),
      addSeaService: (input) => insert(getDb().seaService, { ...input, id: newId("ss") }),
      removeSeaService: (id) => removeFrom(getDb().seaService, id),
    },
    vessels: {
      list: (filter) => delay(getDb().vessels.filter((v) => filter?.includeArchived || !v.archived)),
      getById: (id) => delay(getDb().vessels.find((v) => v.id === id) ?? null),
      create: (input) => insert(getDb().vessels, { ...input, id: newId("v") }),
      update: async (id, patch) => delay(patchIn(getDb().vessels, id, patch, "Vessel")),
      remove: (id) => {
        const db = getDb();
        db.safeManning = db.safeManning.filter((s) => s.vesselId !== id);
        return removeFrom(db.vessels, id);
      },
      listSafeManning: (vesselId) => delay(getDb().safeManning.filter((s) => !vesselId || s.vesselId === vesselId)),
      setSafeManning: async (vesselId, rows) => {
        const db = getDb();
        db.safeManning = [
          ...db.safeManning.filter((s) => s.vesselId !== vesselId),
          ...rows.filter((r) => r.requiredCount > 0).map((r) => ({ vesselId, rankId: r.rankId, requiredCount: r.requiredCount })),
        ];
        persist();
      },
    },
    reference: {
      listRanks: () => delay([...getDb().ranks].sort((a, b) => a.sortOrder - b.sortOrder)),
      listContacts: () => delay(getDb().contacts),
    },
    assignments: {
      list: (filter) =>
        delay(getDb().assignments.filter((a) => (!filter?.crewId || a.crewId === filter.crewId) && (!filter?.vesselId || a.vesselId === filter.vesselId))),
      create: async (input) => {
        const assignment = { ...input, id: newId("a") };
        getDb().assignments.push(assignment);
        persist();
        return delay(assignment);
      },
      update: async (id, patch) => {
        const a = getDb().assignments.find((x) => x.id === id);
        if (!a) throw new Error(`Assignment ${id} not found`);
        Object.assign(a, patch);
        persist();
        return delay(a);
      },
    },
    contracts: {
      list: (filter) =>
        delay(getDb().contracts.filter((k) => (!filter?.crewId || k.crewId === filter.crewId) && (!filter?.vesselId || k.vesselId === filter.vesselId))),
      create: (input) => insert(getDb().contracts, { ...input, id: newId("k") }),
      update: async (id, patch) => delay(patchIn(getDb().contracts, id, patch, "Contract")),
    },
    documents: {
      list: (filter) =>
        delay(
          getDb().documents.filter(
            (d) => (!filter?.crewId || d.crewId === filter.crewId) && (filter?.includePending || d.status === "approved" || d.status === "expired"),
          ),
        ),
      create: (input) => insert(getDb().documents, { ...input, id: newId("d") }),
      update: async (id, patch) => delay(patchIn(getDb().documents, id, patch, "Document")),
      remove: (id) => removeFrom(getDb().documents, id),
    },
    travel: {
      listTickets: (filter) => delay(getDb().tickets.filter((t) => !filter?.crewId || t.crewId === filter.crewId)),
      createTicket: (input) => insert(getDb().tickets, { ...input, id: newId("t") }),
      removeTicket: (id) => removeFrom(getDb().tickets, id),
      listExpenses: (filter) =>
        delay(
          getDb()
            .expenses.filter((e) => !filter?.crewId || e.crewId === filter.crewId)
            .sort((a, b) => b.date.localeCompare(a.date)),
        ),
      createExpense: (input) => insert(getDb().expenses, { ...input, id: newId("ex"), createdAt: new Date().toISOString() }),
      removeExpense: (id) => removeFrom(getDb().expenses, id),
      updateExpense: async (id, patch) => delay(patchIn(getDb().expenses, id, patch, "Expense")),
    },
    payroll: {
      listItems: (filter) =>
        delay((getDb().payrollItems ?? []).filter((p) => (!filter?.crewId || p.crewId === filter.crewId) && (!filter?.period || p.period === filter.period))),
      createItem: (input) => {
        const db = getDb();
        db.payrollItems = db.payrollItems ?? [];
        return insert(db.payrollItems, { ...input, id: newId("pi"), createdAt: new Date().toISOString() });
      },
      removeItem: (id) => removeFrom(getDb().payrollItems, id),
      listPayslips: (filter) =>
        delay(
          (getDb().payslips ?? [])
            .filter((p) => (!filter?.crewId || p.crewId === filter.crewId) && (!filter?.period || p.period === filter.period))
            .sort((a, b) => b.period.localeCompare(a.period)),
        ),
      createPayslip: (input) => {
        const db = getDb();
        db.payslips = db.payslips ?? [];
        return insert(db.payslips, { ...input, id: newId("ps") });
      },
      updatePayslip: async (id, patch) => delay(patchIn(getDb().payslips, id, patch, "Payslip")),
      removePayslip: (id) => removeFrom(getDb().payslips, id),
    },
    appraisals: {
      list: (filter) =>
        delay(
          (getDb().appraisals ?? [])
            .filter((a) => (!filter?.crewId || a.crewId === filter.crewId) && (!filter?.vesselId || a.vesselId === filter.vesselId))
            .sort((a, b) => b.periodTo.localeCompare(a.periodTo) || b.createdAt.localeCompare(a.createdAt)),
        ),
      create: (input) => {
        const db = getDb();
        db.appraisals = db.appraisals ?? [];
        return insert(db.appraisals, { ...input, id: newId("ap"), createdAt: new Date().toISOString() });
      },
      update: async (id, patch) => delay(patchIn(getDb().appraisals, id, patch, "Appraisal")),
    },
    outbox: {
      pendingCount: async () => {
        const db = getDb();
        return delay((db.messages ?? []).filter((m) => m.queued).length + db.requests.filter((r) => r.queued).length, 0);
      },
      flush: async () => {
        const db = getDb();
        let n = 0;
        for (const row of [...(db.messages ?? []), ...db.requests]) {
          if (row.queued) {
            delete row.queued;
            n += 1;
          }
        }
        if (n) persist();
        return delay(n, 0);
      },
    },
    ism: {
      list: (filter) =>
        delay(
          getDb()
            .ism.filter((d) => !filter?.vesselId || d.vesselId === filter.vesselId)
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
        ),
      create: (input) => insert(getDb().ism, { ...input, id: newId("ism") }),
      update: async (id, patch) => delay(patchIn(getDb().ism, id, patch, "ISM")),
    },
    announcements: {
      list: () => delay([...getDb().announcements].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt))),
      create: (input) => insert(getDb().announcements, { ...input, id: newId("an") }),
      update: async (id, patch) => delay(patchIn(getDb().announcements, id, patch, "Announcement")),
      remove: (id) => removeFrom(getDb().announcements, id),
      markRead: async (id, userId) => {
        const a = getDb().announcements.find((x) => x.id === id);
        if (a && !a.reads?.[userId]) {
          a.reads = { ...(a.reads ?? {}), [userId]: new Date().toISOString() };
          persist();
        }
      },
    },
    qms: {
      list: () => delay([...(getDb().qms ?? [])].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))),
      create: (input) => {
        const db = getDb();
        db.qms = db.qms ?? [];
        return insert(db.qms, { ...input, id: newId("qms") });
      },
      update: async (id, patch) => delay(patchIn(getDb().qms ?? [], id, patch, "QMS")),
      acknowledge: async (id, userId) => {
        const d = (getDb().qms ?? []).find((x) => x.id === id);
        if (d && !d.acks[userId]) {
          d.acks = { ...d.acks, [userId]: new Date().toISOString() };
          persist();
        }
      },
    },
    messages: {
      list: (filter) =>
        delay((getDb().messages ?? []).filter((m) => !filter?.crewId || m.crewId === filter.crewId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))),
      create: (input) => {
        const db = getDb();
        db.messages = db.messages ?? [];
        return insert(db.messages, { ...input, id: newId("msg"), createdAt: new Date().toISOString(), readAt: null, ...(offline() ? { queued: true } : {}) });
      },
      markRead: async (crewId, readerIsOffice) => {
        const now = new Date().toISOString();
        let changed = false;
        (getDb().messages ?? []).forEach((m) => {
          // Ofis okuyorsa personelin mesajları, personel okuyorsa ofisin mesajları okunur
          if (m.crewId === crewId && m.fromOffice !== readerIsOffice && !m.readAt) {
            m.readAt = now;
            changed = true;
          }
        });
        if (changed) persist();
      },
    },
    complaints: {
      // Ofis listesi: sahip anahtarı hiç döndürülmez
      list: () => delay([...(getDb().complaints ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(({ ownerKey: _ownerKey, ...rest }) => rest)),
      listMine: (ownerKey) =>
        delay([...(getDb().complaints ?? [])].filter((c) => c.ownerKey === ownerKey).sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
      findByCode: (code) => delay((getDb().complaints ?? []).find((c) => c.trackingCode === code.trim().toUpperCase()) ?? null),
      create: (input) => {
        const db = getDb();
        db.complaints = db.complaints ?? [];
        return insert(db.complaints, {
          ...input,
          id: newId("cp"),
          trackingCode: trackingCode(),
          createdAt: new Date().toISOString(),
          status: "new" as const,
          replies: [],
        });
      },
      update: async (id, patch) => delay(patchIn(getDb().complaints ?? [], id, patch, "Complaint")),
    },
    requests: {
      list: (filter) =>
        delay(
          getDb()
            .requests.filter((r) => (!filter?.crewId || r.crewId === filter.crewId) && (!filter?.status || r.status === filter.status))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ),
      create: async (input) => {
        const request = { ...input, id: newId("rq"), status: "open" as const, createdAt: new Date().toISOString(), ...(offline() ? { queued: true } : {}) };
        getDb().requests.push(request);
        persist();
        return delay(request);
      },
      update: async (id, patch) => {
        const r = getDb().requests.find((x) => x.id === id);
        if (r) {
          Object.assign(r, patch);
          persist();
        }
      },
    },
    notifications: {
      listForUser: (userId) =>
        delay(
          getDb()
            .notifications.filter((n) => n.userId === userId)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ),
      markRead: async (id) => {
        const n = getDb().notifications.find((x) => x.id === id);
        if (n && !n.readAt) {
          n.readAt = new Date().toISOString();
          persist();
        }
      },
      markAllRead: async (userId) => {
        const now = new Date().toISOString();
        getDb().notifications.forEach((n) => {
          if (n.userId === userId && !n.readAt) n.readAt = now;
        });
        persist();
      },
      create: async (input) => {
        getDb().notifications.push({ ...input, id: newId("nt"), createdAt: new Date().toISOString(), readAt: null });
        persist();
      },
    },
    resetDemoData: async () => {
      resetDb();
    },
  };
}
