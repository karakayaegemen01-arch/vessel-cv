"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { DashboardView } from "@/modules/dashboard/DashboardView";

export default function DashboardPage() {
  return (
    <OfficeSection sectionKey="dashboard">
      <DashboardView />
    </OfficeSection>
  );
}
