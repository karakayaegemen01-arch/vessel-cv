"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { InboxView } from "@/modules/comms/InboxView";

export default function Page() {
  return (
    <OfficeSection sectionKey="inbox">
      <InboxView />
    </OfficeSection>
  );
}
