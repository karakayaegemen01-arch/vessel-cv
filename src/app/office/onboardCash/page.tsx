"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { OnboardCashView } from "@/modules/payroll/OnboardCashView";

export default function OnboardCashPage() {
  return (
    <OfficeSection sectionKey="onboardCash">
      <OnboardCashView />
    </OfficeSection>
  );
}
