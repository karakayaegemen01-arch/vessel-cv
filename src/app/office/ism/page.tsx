"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { IsmView } from "@/modules/ism/IsmView";

export default function IsmPage() {
  return (
    <OfficeSection sectionKey="ism">
      <IsmView />
    </OfficeSection>
  );
}
