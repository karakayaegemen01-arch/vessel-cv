"use client";

import { useParams } from "next/navigation";
import { OfficeSection } from "@/components/layout/OfficeSection";
import { VesselDetailView } from "@/modules/fleet/VesselDetailView";

export default function VesselPage() {
  const { vesselId } = useParams<{ vesselId: string }>();
  return (
    <OfficeSection sectionKey="fleet">
      <VesselDetailView vesselId={vesselId} />
    </OfficeSection>
  );
}
