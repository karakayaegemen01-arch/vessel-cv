import type { Repositories } from "@/data/contracts/repositories";

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
import { delay, getDb, persist, resetDb } from "./mock-store";

export function createMockRepositories(): Repositories {
  return {
    users: {
      list: () => delay(getDb().users),
      getById: (id) => delay(getDb().users.find((u) => u.id === id) ?? null),
    },
    crew: {
      list: (filter) => {
        const db = getDb();
        let rows = db.crew;
        if (filter?.status) rows = rows.filter((c) => c.status === filter.status);
        if (filter?.vesselId) {
          const ids = new Set(
            db.assignments
              .filter((a) => a.vesselId === filter.vesselId && a.status === "onboard")
              .map((a) => a.crewId),
          );
          rows = rows.filter((c) => ids.has(c.id));
        }
        return delay(rows);
      },
      getById: (id) => delay(getDb().crew.find((c) => c.id === id) ?? null),
    },
    vessels: {
      list: () => delay(getDb().vessels),
      getById: (id) => delay(getDb().vessels.find((v) => v.id === id) ?? null),
      listSafeManning: (vesselId) =>
        delay(getDb().safeManning.filter((s) => !vesselId || s.vesselId === vesselId)),
    },
    reference: {
      listRanks: () => delay([...getDb().ranks].sort((a, b) => a.sortOrder - b.sortOrder)),
      listContacts: () => delay(getDb().contacts),
    },
    assignments: {
      list: (filter) =>
        delay(
          getDb().assignments.filter(
            (a) =>
              (!filter?.crewId || a.crewId === filter.crewId) &&
              (!filter?.vesselId || a.vesselId === filter.vesselId),
          ),
        ),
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
        delay(
          getDb().contracts.filter(
            (k) =>
              (!filter?.crewId || k.crewId === filter.crewId) &&
              (!filter?.vesselId || k.vesselId === filter.vesselId),
          ),
        ),
    },
    documents: {
      list: (filter) =>
        delay(getDb().documents.filter((d) => !filter?.crewId || d.crewId === filter.crewId)),
    },
    travel: {
      listTickets: (filter) =>
        delay(getDb().tickets.filter((t) => !filter?.crewId || t.crewId === filter.crewId)),
    },
    announcements: {
      list: () =>
        delay(
          [...getDb().announcements].sort(
            (a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt),
          ),
        ),
    },
    requests: {
      list: (filter) =>
        delay(
          getDb()
            .requests.filter(
              (r) => (!filter?.crewId || r.crewId === filter.crewId) && (!filter?.status || r.status === filter.status),
            )
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ),
      create: async (input) => {
        const request = { ...input, id: newId("rq"), status: "open" as const, createdAt: new Date().toISOString() };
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
