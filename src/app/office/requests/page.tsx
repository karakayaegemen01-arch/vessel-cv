"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { RequestsView } from "@/modules/comms/RequestsView";

export default function Page() {
  return (
    <OfficeSection sectionKey="requests">
      <RequestsView />
    </OfficeSection>
  );
}
