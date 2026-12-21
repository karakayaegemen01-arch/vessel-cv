"use client";

import { useMemo } from "react";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { computePeriod } from "@/domain/rules/payroll";
import type { ListRow } from "./PayrollListTable";

/** Ayın bordro satırları: yayınlananlar (dondurulmuş) + yayınlanmamışların canlı hesabı */
export function usePayrollRows(period: string) {
  const { data } = useRepoQuery(
    async (r) => {
      const [crew, assignments, contracts, ranks, vessels, items, slips] = await Promise.all([
        r.crew.list(),
        r.assignments.list(),
        r.contracts.list(),
        r.reference.listRanks(),
        r.vessels.list({ includeArchived: true }),
        r.payroll.listItems({ period }),
        r.payroll.listPayslips({ period }),
      ]);
      return { crew, assignments, contracts, ranks, vessels, items, slips };
    },
    [period],
  );

  const rows = useMemo<ListRow[]>(() => {
    if (!data) return [];
    const drafts = computePeriod(period, data);
    const crewById = new Map(data.crew.map((c) => [c.id, c]));
    const out: ListRow[] = [];
    const used = new Set<string>();
    for (const d of drafts) {
      const slip = data.slips.find((s) => s.crewId === d.crewId && s.vesselId === d.vesselId && !used.has(s.id));
      if (slip) used.add(slip.id);
      out.push({ key: `${d.crewId}:${d.vesselId}`, draft: slip ? undefined : d, slip, data: slip ?? d, crew: crewById.get(d.crewId) });
    }
    for (const s of data.slips.filter((x) => !used.has(x.id))) out.push({ key: `${s.crewId}:${s.vesselId}`, slip: s, data: s, crew: crewById.get(s.crewId) });
    return out
      .map((r) => ({ ...r, rank: data.ranks.find((x) => x.id === r.data.rankId), vessel: data.vessels.find((v) => v.id === r.data.vesselId) }))
      .sort((a, b) => (a.vessel?.name ?? "").localeCompare(b.vessel?.name ?? "") || (a.rank?.sortOrder ?? 0) - (b.rank?.sortOrder ?? 0));
  }, [data, period]);

  return { data, rows };
}
