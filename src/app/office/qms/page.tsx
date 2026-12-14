"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { QmsView } from "@/modules/comms/QmsView";

export default function Page() {
  return (
    <OfficeSection sectionKey="qms">
      <QmsView />
    </OfficeSection>
  );
}
