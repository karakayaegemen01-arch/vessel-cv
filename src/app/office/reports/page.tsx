"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { ReportsView } from "@/modules/reports/ReportsView";

export default function ReportsPage() {
  return (
    <OfficeSection sectionKey="reports">
      <ReportsView />
    </OfficeSection>
  );
}
