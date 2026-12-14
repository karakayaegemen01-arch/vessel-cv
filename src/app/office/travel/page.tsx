"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { TravelView } from "@/modules/travel/TravelView";

export default function TravelPage() {
  return (
    <OfficeSection sectionKey="travel">
      <TravelView />
    </OfficeSection>
  );
}
