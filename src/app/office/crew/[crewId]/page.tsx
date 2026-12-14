"use client";

import { useParams } from "next/navigation";
import { OfficeSection } from "@/components/layout/OfficeSection";
import { CrewProfileView } from "@/modules/crew/profile/CrewProfileView";

export default function CrewProfilePage() {
  const { crewId } = useParams<{ crewId: string }>();
  return (
    <OfficeSection sectionKey="crew">
      <CrewProfileView crewId={crewId} />
    </OfficeSection>
  );
}
