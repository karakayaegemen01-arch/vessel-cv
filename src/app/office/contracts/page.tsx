"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { ContractsView } from "@/modules/contracts/ContractsView";

export default function ContractsPage() {
  return (
    <OfficeSection sectionKey="contracts">
      <ContractsView />
    </OfficeSection>
  );
}
