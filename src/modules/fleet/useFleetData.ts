"use client";

import { useRepoQuery } from "@/core/hooks/useRepoQuery";

/** Filo ekranlarının ortak verisi */
export function useFleetData() {
  return useRepoQuery(async (r) => {
    const [vessels, crew, ranks, assignments, contacts, requests, documents, contracts] = await Promise.all([
      r.vessels.list(),
      r.crew.list(),
      r.reference.listRanks(),
      r.assignments.list(),
      r.reference.listContacts(),
      r.requests.list(),
      r.documents.list(),
      r.contracts.list(),
    ]);
    return { vessels, crew, ranks, assignments, contacts, requests, documents, contracts };
  }, []);
}

export type FleetData = NonNullable<ReturnType<typeof useFleetData>["data"]>;
