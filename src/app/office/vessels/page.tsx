"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { VesselsView } from "@/modules/vessels/VesselsView";

export default function Page() {
  return (
    <OfficeSection sectionKey="vessels">
      <VesselsView />
    </OfficeSection>
  );
}
