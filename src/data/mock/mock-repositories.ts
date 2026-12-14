import type { Repositories } from "@/data/contracts/repositories";
import { delay, getDb, resetDb } from "./mock-store";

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
    resetDemoData: async () => {
      resetDb();
    },
  };
}
