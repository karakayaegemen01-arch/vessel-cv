"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { ApprovalsView } from "@/modules/documents/ApprovalsView";

export default function Page() {
  return (
    <OfficeSection sectionKey="approvals">
      <ApprovalsView />
    </OfficeSection>
  );
}
