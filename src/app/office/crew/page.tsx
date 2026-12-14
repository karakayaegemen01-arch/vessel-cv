"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { CrewPoolView } from "@/modules/crew/CrewPoolView";

export default function CrewPage() {
  return (
    <OfficeSection sectionKey="crew">
      <CrewPoolView />
    </OfficeSection>
  );
}
