"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { AppraisalsView } from "@/modules/appraisals/AppraisalsView";

export default function AppraisalsPage() {
  return (
    <OfficeSection sectionKey="appraisals">
      <AppraisalsView />
    </OfficeSection>
  );
}
