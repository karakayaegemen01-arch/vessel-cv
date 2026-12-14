"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { ComplaintsView } from "@/modules/comms/ComplaintsView";

export default function Page() {
  return (
    <OfficeSection sectionKey="complaints">
      <ComplaintsView />
    </OfficeSection>
  );
}
