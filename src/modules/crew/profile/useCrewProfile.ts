"use client";

import { useRepoQuery } from "@/core/hooks/useRepoQuery";

export function useCrewProfile(crewId: string) {
  return useRepoQuery(
    async (r) => {
      const [member, ranks, vessels, assignments, allAssignments, contracts, documents, seaService, users] = await Promise.all([
        r.crew.getById(crewId),
        r.reference.listRanks(),
        r.vessels.list({ includeArchived: true }),
        r.assignments.list({ crewId }),
        r.assignments.list(),
        r.contracts.list({ crewId }),
        r.documents.list({ crewId }),
        r.crew.listSeaService(crewId),
        r.users.list(),
      ]);
      return {
        member,
        ranks,
        vessels,
        assignments,
        allAssignments,
        contracts,
        documents,
        seaService,
        account: users.find((u) => u.crewMemberId === crewId) ?? null,
      };
    },
    [crewId],
  );
}

export type CrewProfileData = NonNullable<ReturnType<typeof useCrewProfile>["data"]>;
