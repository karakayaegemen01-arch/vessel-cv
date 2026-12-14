"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { FleetView } from "@/modules/fleet/FleetView";

export default function FleetPage() {
  return (
    <OfficeSection sectionKey="fleet">
      <FleetView />
    </OfficeSection>
  );
}
