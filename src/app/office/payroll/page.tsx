"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { PayrollView } from "@/modules/payroll/PayrollView";

export default function PayrollPage() {
  return (
    <OfficeSection sectionKey="payroll">
      <PayrollView />
    </OfficeSection>
  );
}
