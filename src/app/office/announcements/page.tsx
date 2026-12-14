"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { AnnouncementsView } from "@/modules/comms/AnnouncementsView";

export default function Page() {
  return (
    <OfficeSection sectionKey="announcements">
      <AnnouncementsView />
    </OfficeSection>
  );
}
