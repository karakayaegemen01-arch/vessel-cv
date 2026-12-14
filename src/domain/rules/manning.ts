import type { Assignment, SafeManningRequirement } from "@/domain/types";

export interface ManningGap {
  vesselId: string;
  rankId: string;
  required: number;
  actual: number;
  missing: number;
}

/** Safe manning gereksinimi ile gemideki (onboard) atamaları karşılaştırır */
export function computeManningGaps(
  requirements: SafeManningRequirement[],
  assignments: Assignment[],
): ManningGap[] {
  return requirements
    .map((req) => {
      const actual = assignments.filter(
        (a) => a.status === "onboard" && a.vesselId === req.vesselId && a.rankId === req.rankId,
      ).length;
      return {
        vesselId: req.vesselId,
        rankId: req.rankId,
        required: req.requiredCount,
        actual,
        missing: Math.max(0, req.requiredCount - actual),
      };
    })
    .filter((g) => g.missing > 0);
}
